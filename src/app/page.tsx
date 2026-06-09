export default function HomePage() {
  return (
    <main>
      <section>
        <p>Purple Olive Liverpool</p>
        <h1>AI receptionist booking dashboard</h1>
        <p>
          Booking rules, admin approvals, Twilio SMS, and ElevenLabs voice tools will be built here.
        </p>
        <div className="home-actions">
          <a className="button-link" href="/admin/login">
            Admin login
          </a>
          <a className="button-link secondary" href="/admin/bookings">
            Open dashboard
          </a>
        </div>
      </section>
    </main>
  );
}
