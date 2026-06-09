import { listAdminAuditLogsPayload } from "@/server/adminAudit/listAdminAuditLogs";

import { LogoutButton } from "../bookings/LogoutButton";

export const dynamic = "force-dynamic";

type AdminAuditLogsPageProps = {
  searchParams: Promise<{
    limit?: string;
  }>;
};

export default async function AdminAuditLogsPage({ searchParams }: AdminAuditLogsPageProps) {
  const params = await searchParams;
  const response = await listAdminAuditLogsPayload({
    limit: params.limit,
  });

  return (
    <main>
      <section>
        <div className="admin-header">
          <p>{response.business.name}</p>
          <div className="admin-nav">
            <a href="/admin/bookings">Bookings</a>
            <a href="/admin/call-logs">Call logs</a>
            <LogoutButton />
          </div>
        </div>
        <h1>Admin audit logs</h1>
        <p>
          Showing the latest {response.limit} admin changes. Use this trail to review who changed
          bookings and when.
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
        {response.auditLogs.length === 0 ? (
          <p>No admin audit logs yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Entity</th>
                <th scope="col">IP</th>
                <th scope="col">Metadata</th>
              </tr>
            </thead>
            <tbody>
              {response.auditLogs.map((auditLog) => (
                <tr key={auditLog.id}>
                  <td>
                    {new Intl.DateTimeFormat("en-GB", {
                      timeZone: response.business.timeZone,
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(auditLog.createdAt))}
                  </td>
                  <td>{auditLog.actor}</td>
                  <td>{auditLog.action.replaceAll("_", " ")}</td>
                  <td>
                    {auditLog.entityType ?? "—"}
                    {auditLog.entityId ? (
                      <>
                        <br />
                        <code>{auditLog.entityId}</code>
                      </>
                    ) : null}
                  </td>
                  <td>{auditLog.ipAddress ?? "Unknown"}</td>
                  <td>
                    {auditLog.metadata === null ? (
                      "—"
                    ) : (
                      <code>{JSON.stringify(auditLog.metadata)}</code>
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
