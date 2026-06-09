import { listBookingsPayload } from "@/server/bookings/listBookings";

import { BookingActions } from "./BookingActions";
import { CreateBookingForm } from "./CreateBookingForm";
import { LogoutButton } from "./LogoutButton";

export const dynamic = "force-dynamic";

type AdminBookingsPageProps = {
  searchParams: Promise<{
    date?: string;
  }>;
};

export default async function AdminBookingsPage({ searchParams }: AdminBookingsPageProps) {
  const params = await searchParams;
  const response = await listBookingsPayload({
    date: params.date,
  });

  return (
    <main>
      <section>
        <div className="admin-header">
          <p>{response.business.name}</p>
          <div className="admin-nav">
            <a href="/admin/call-logs">Call logs</a>
            <a href="/admin/audit-logs">Audit logs</a>
            <LogoutButton />
          </div>
        </div>
        <h1>Bookings for {response.date}</h1>
        <CreateBookingForm defaultDate={response.date} />
        <form className="date-filter-form">
          <label htmlFor="date">Choose date</label>
          <input id="date" name="date" type="date" defaultValue={response.date} />
          <button type="submit">View bookings</button>
          <a
            className="button-link secondary"
            href={`/api/admin/bookings/export?date=${response.date}`}
          >
            Export CSV
          </a>
        </form>
        {response.bookings.length === 0 ? (
          <p>No bookings found for this date.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Name</th>
                <th scope="col">Phone</th>
                <th scope="col">Party</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {response.bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>
                    {new Intl.DateTimeFormat("en-GB", {
                      timeZone: response.business.timeZone,
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(booking.startsAt))}
                  </td>
                  <td>{booking.customer.name}</td>
                  <td>{booking.customer.phoneNumber}</td>
                  <td>{booking.partySize}</td>
                  <td>{booking.status.replaceAll("_", " ")}</td>
                  <td>
                    <BookingActions
                      bookingId={booking.id}
                      status={booking.status}
                      startsAt={booking.startsAt}
                      partySize={booking.partySize}
                      notes={booking.notes}
                      timeZone={response.business.timeZone}
                    />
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
