const officialApiBaseUrl = "https://api.elevenlabs.io";

try {
  const mode = readMode(process.argv.slice(2));

  if (mode === "help") {
    printHelp();
    process.exit(0);
  }

  const config = getConfig(process.env, mode);
  const phoneNumbers = await requestJson(
    `${config.apiBaseUrl}/v1/convai/phone-numbers?provider=twilio`,
    {
      headers: apiHeaders(config.apiKey),
    },
  );

  if (!Array.isArray(phoneNumbers)) {
    throw new Error("ElevenLabs returned an invalid phone number list");
  }

  let phoneNumber = phoneNumbers.find((candidate) => candidate.phone_number === config.phoneNumber);

  if (mode === "apply") {
    phoneNumber ??= await importPhoneNumber(config);
    phoneNumber = await assignPhoneNumber(config, phoneNumber);
  }

  assertPhoneReady(config, phoneNumber);
  console.log(
    `PASS Twilio number ${maskPhoneNumber(config.phoneNumber)} is assigned to the expected agent`,
  );
  console.log(`Phone number ID: ${phoneNumber.phone_number_id}`);
  console.log(`ElevenLabs environment: ${phoneNumber.assigned_agent.environment ?? "default"}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

function readMode(args) {
  const supportedArguments = new Set(["--apply", "--check", "--help"]);
  const unknownArgument = args.find((argument) => !supportedArguments.has(argument));

  if (unknownArgument) {
    throw new Error(`Unknown argument: ${unknownArgument}`);
  }

  if (args.includes("--help")) return "help";
  if (args.includes("--apply") && args.includes("--check")) {
    throw new Error("Choose either --check or --apply, not both");
  }

  return args.includes("--apply") ? "apply" : "check";
}

function getConfig(env, selectedMode) {
  const requiredEnvironment = [
    ["ELEVENLABS_API_KEY", env.ELEVENLABS_API_KEY],
    ["ELEVENLABS_AGENT_ID", env.ELEVENLABS_AGENT_ID],
  ];

  if (selectedMode === "apply") {
    requiredEnvironment.push(
      ["TWILIO_ACCOUNT_SID", env.TWILIO_ACCOUNT_SID],
      ["TWILIO_AUTH_TOKEN", env.TWILIO_AUTH_TOKEN],
    );
  }

  const missingEnvironment = requiredEnvironment
    .filter(([, value]) => !value?.trim())
    .map(([name]) => name);

  if (missingEnvironment.length > 0) {
    throw new Error(`Missing required environment: ${missingEnvironment.join(", ")}`);
  }

  const phoneNumber = (env.TWILIO_VOICE_NUMBER || env.TWILIO_FROM_NUMBER)?.trim();

  if (!phoneNumber) {
    throw new Error("Missing required environment: TWILIO_VOICE_NUMBER or TWILIO_FROM_NUMBER");
  }

  if (!/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
    throw new Error("The Twilio voice number must use E.164 format, for example +441234567890");
  }

  const apiBaseUrl = getApiBaseUrl(env);

  return {
    apiBaseUrl,
    apiKey: env.ELEVENLABS_API_KEY.trim(),
    agentId: env.ELEVENLABS_AGENT_ID.trim(),
    environment: env.ELEVENLABS_ENVIRONMENT?.trim() || "production",
    label:
      env.ELEVENLABS_PHONE_LABEL?.trim() ||
      `${env.BUSINESS_NAME?.trim() || "AI Receptionist"} Phone`,
    phoneNumber,
    twilioAccountSid: env.TWILIO_ACCOUNT_SID?.trim() ?? "",
    twilioAuthToken: env.TWILIO_AUTH_TOKEN?.trim() ?? "",
  };
}

function getApiBaseUrl(env) {
  const apiBaseUrl = new URL(env.ELEVENLABS_API_BASE_URL || officialApiBaseUrl);
  const isOfficialApi = apiBaseUrl.origin === officialApiBaseUrl;
  const isTestApi =
    env.NODE_ENV === "test" && ["127.0.0.1", "localhost"].includes(apiBaseUrl.hostname);

  if (!isOfficialApi && !isTestApi) {
    throw new Error("ELEVENLABS_API_BASE_URL must use the official ElevenLabs API");
  }

  return apiBaseUrl.origin;
}

async function importPhoneNumber(config) {
  console.log(`Importing Twilio number ${maskPhoneNumber(config.phoneNumber)} into ElevenLabs`);

  const response = await requestJson(`${config.apiBaseUrl}/v1/convai/phone-numbers`, {
    method: "POST",
    headers: apiHeaders(config.apiKey),
    body: JSON.stringify({
      provider: "twilio",
      label: config.label,
      phone_number: config.phoneNumber,
      sid: config.twilioAccountSid,
      token: config.twilioAuthToken,
    }),
  });

  if (!response?.phone_number_id) {
    throw new Error("ElevenLabs imported the number but did not return a phone number ID");
  }

  return {
    provider: "twilio",
    phone_number: config.phoneNumber,
    phone_number_id: response.phone_number_id,
    assigned_agent: null,
  };
}

async function assignPhoneNumber(config, phoneNumber) {
  if (!phoneNumber?.phone_number_id) {
    throw new Error("The matching ElevenLabs phone number has no phone number ID");
  }

  console.log(
    `Assigning ${maskPhoneNumber(config.phoneNumber)} to the configured ElevenLabs agent`,
  );

  return requestJson(
    `${config.apiBaseUrl}/v1/convai/phone-numbers/${encodeURIComponent(phoneNumber.phone_number_id)}`,
    {
      method: "PATCH",
      headers: apiHeaders(config.apiKey),
      body: JSON.stringify({
        agent_id: config.agentId,
        environment: config.environment,
        label: config.label,
      }),
    },
  );
}

function assertPhoneReady(config, phoneNumber) {
  if (!phoneNumber) {
    throw new Error(
      `Twilio number ${maskPhoneNumber(config.phoneNumber)} is not imported into ElevenLabs. Run the command again with --apply.`,
    );
  }

  if (phoneNumber.provider !== "twilio") {
    throw new Error("The matching ElevenLabs number is not configured with the Twilio provider");
  }

  if (phoneNumber.phone_number !== config.phoneNumber) {
    throw new Error(
      "ElevenLabs returned a different phone number than the configured Twilio number",
    );
  }

  if (!phoneNumber.phone_number_id) {
    throw new Error("The matching ElevenLabs phone number has no phone number ID");
  }

  if (phoneNumber.assigned_agent?.agent_id !== config.agentId) {
    throw new Error(
      `Twilio number ${maskPhoneNumber(config.phoneNumber)} is not assigned to ELEVENLABS_AGENT_ID. Run the command again with --apply.`,
    );
  }

  const assignedEnvironment = phoneNumber.assigned_agent.environment;

  if (assignedEnvironment && assignedEnvironment !== config.environment) {
    throw new Error(
      `Twilio number is assigned to ElevenLabs environment ${assignedEnvironment}, expected ${config.environment}`,
    );
  }
}

async function requestJson(url, init) {
  const response = await fetch(url, init);
  const responseText = await response.text();
  let payload = null;

  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error(`ElevenLabs returned invalid JSON with HTTP ${response.status}`);
    }
  }

  if (!response.ok) {
    throw new Error(`ElevenLabs API request failed with HTTP ${response.status}`);
  }

  return payload;
}

function apiHeaders(apiKey) {
  return {
    "Content-Type": "application/json",
    "xi-api-key": apiKey,
  };
}

function maskPhoneNumber(phoneNumber) {
  return `ending ${phoneNumber.slice(-4)}`;
}

function printHelp() {
  console.log(`Usage: node scripts/configure-elevenlabs-phone.mjs [--check|--apply]

--check  Verify that the configured Twilio voice number is imported and assigned. This is the default.
--apply  Import the Twilio number when missing and assign ELEVENLABS_AGENT_ID.
--help   Show this help message.`);
}
