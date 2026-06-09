import { listCallLogsPayload } from "@/server/twilio/listCallLogs";

import { LogoutButton } from "../bookings/LogoutButton";

export const dynamic = "force-dynamic";

type AdminCallLogsPageProps = {
  searchParams: Promise<{
    limit?: string;
  }>;
};

export default async function AdminCallLogsPage({ searchParams }: AdminCallLogsPageProps) {
  const params = await searchParams;
  const response = await listCallLogsPayload({
    limit: params.limit,
  });

  return (
    <main>
      <section>
        <div className="admin-header">
          <p>{response.business.name}</p>
          <div className="admin-nav">
            <a href="/admin/bookings">Bookings</a>
            <a href="/admin/audit-logs">Audit logs</a>
            <LogoutButton />
          </div>
        </div>
        <h1>Recent call logs</h1>
        <p>
          Showing the latest {response.limit} Twilio call status events. Use this during rollout to
          confirm callbacks are reaching the app before routing the real restaurant number.
        </p>
        <form className="date-filter-form">
          <label htmlFor="limit">Rows</label>
          <input
            id="limit"
            name="limit"
            type="number"
            min="1"
            max="100"
            defaultValue={response.limit}
          />
          <button type="submit">Refresh</button>
        </form>
        {response.callLogs.length === 0 ? (
          <p>No call logs yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Updated</th>
                <th scope="col">Status</th>
                <th scope="col">From</th>
                <th scope="col">To</th>
                <th scope="col">Duration</th>
                <th scope="col">Call SID</th>
              </tr>
            </thead>
            <tbody>
              {response.callLogs.map((callLog) => (
                <tr key={callLog.id}>
                  <td>
                    {new Intl.DateTimeFormat("en-GB", {
                      timeZone: response.business.timeZone,
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(callLog.updatedAt))}
                  </td>
                  <td>{callLog.callStatus.replaceAll("-", " ")}</td>
                  <td>{callLog.fromNumber ?? "Unknown"}</td>
                  <td>{callLog.toNumber ?? "Unknown"}</td>
                  <td>{formatDuration(callLog.callDurationSeconds)}</td>
                  <td>
                    <code>{callLog.twilioCallSid}</code>
                    {callLog.sequenceNumber === null ? null : (
                      <p className="muted">Event #{callLog.sequenceNumber}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

function formatDuration(durationSeconds: number | null): string {
  if (durationSeconds === null) {
    return "—";
  }

  if (durationSeconds < 60) {
    return `${durationSeconds}s`;
  }

  const minutes = Math.floor(durationSeconds / 60);
  const seconds = durationSeconds % 60;

  return `${minutes}m ${seconds}s`;
}
