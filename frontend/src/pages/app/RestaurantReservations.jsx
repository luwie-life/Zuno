
import { useState } from 'react';
import {
  CalendarDays,
  Clock3,
  Users,
  Phone,
  Mail,
  Check,
  X,
} from 'lucide-react';
import { api, qs } from '../../lib/api.js';
import { naira, label } from '../../lib/format.js';
import {
  Badge,
  Card,
  Empty,
  ErrorNote,
  Input,
  Loading,
  PageHeader,
  Select,
  Table,
  useApi,
  useAction,
} from '../../components/ui.jsx';

export default function RestaurantReservations() {
  const [filters, setFilters] = useState({
    status: '',
    date: '',
  });

  const [page, setPage] = useState(1);
  const [run, busy] = useAction();

  const { data, loading, error, reload } = useApi(
    () => api(`/restaurant-reservations${qs({
      ...filters,
      page,
      limit: 20,
    })}`, { biz: true }),
    [filters, page]
  );

  const reservations = data?.items || [];

  const updateStatus = (reservation, status) => {
    const messages = {
      confirmed: 'Reservation confirmed',
      declined: 'Reservation declined',
      cancelled: 'Reservation cancelled',
      completed: 'Reservation completed',
      no_show: 'Customer marked as no-show',
    };

    run(async () => {
      await api(`/restaurant-reservations/${reservation._id}`, {
        method: 'PATCH',
        biz: true,
        body: { status },
      });

      reload();
    }, messages[status]);
  };

  return (
    <>
      <PageHeader
        title="Table reservations"
        sub="Review customer requests and manage your restaurant's table reservations."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-sm text-muted">Reservations on this page</p>
          <p className="mt-2 font-display text-2xl font-bold">
            {reservations.length}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-muted">Awaiting confirmation</p>
          <p className="mt-2 font-display text-2xl font-bold">
            {reservations.filter((item) => item.status === 'pending').length}
          </p>
        </Card>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Select
          value={filters.status}
          onChange={(event) => {
            setFilters((current) => ({
              ...current,
              status: event.target.value,
            }));
            setPage(1);
          }}
          aria-label="Filter reservations by status"
        >
          <option value="">All reservations</option>
          {[
            'pending',
            'confirmed',
            'declined',
            'cancelled',
            'completed',
            'no_show',
          ].map((status) => (
            <option key={status} value={status}>
              {label(status)}
            </option>
          ))}
        </Select>

        <Input
          type="date"
          value={filters.date}
          aria-label="Filter by reservation date"
          onChange={(event) => {
            setFilters((current) => ({
              ...current,
              date: event.target.value,
            }));
            setPage(1);
          }}
        />

        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setFilters({ status: '', date: '' });
            setPage(1);
          }}
        >
          Clear filters
        </button>
      </div>

      <Card>
        {loading ? (
          <Loading text="Loading reservations..." />
        ) : error ? (
          <div className="p-4">
            <ErrorNote error={error} retry={reload} />
          </div>
        ) : reservations.length === 0 ? (
          <Empty
            icon={CalendarDays}
            title="No reservations yet"
            hint="Customer table reservation requests from your online storefront will appear here."
          />
        ) : (
          <>
            <Table head={[
              'Customer',
              'Party',
              'Requested time',
              'Status',
              'Actions',
            ]}>
              {reservations.map((reservation) => (
                <tr key={reservation._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">
                      {reservation.customerInfo?.name}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {reservation.reference}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      <Phone className="mr-1 inline h-3 w-3" />
                      {reservation.customerInfo?.phone}
                    </p>
                    <p className="text-xs text-muted">
                      <Mail className="mr-1 inline h-3 w-3" />
                      {reservation.customerInfo?.email}
                    </p>
                  </td>

                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted" />
                      {reservation.partySize} guests
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <p>{reservation.localDate}</p>
                    <p className="mt-1 text-xs text-muted">
                      <Clock3 className="mr-1 inline h-3 w-3" />
                      {reservation.startTime}
                    </p>
                  </td>

                  <td className="px-4 py-3">
                    <Badge>{label(reservation.status)}</Badge>
                  </td>

                  <td className="px-4 py-3">
                    {reservation.status === 'pending' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn-primary !min-h-9 !px-3"
                          disabled={busy}
                          onClick={() => updateStatus(reservation, 'confirmed')}
                        >
                          <Check className="h-4 w-4" />
                          Confirm
                        </button>

                        <button
                          type="button"
                          className="btn-secondary !min-h-9 !px-3"
                          disabled={busy}
                          onClick={() => updateStatus(reservation, 'declined')}
                        >
                          <X className="h-4 w-4" />
                          Decline
                        </button>
                      </div>
                    )}

                    {reservation.status === 'confirmed' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn-primary !min-h-9 !px-3"
                          disabled={busy}
                          onClick={() => updateStatus(reservation, 'completed')}
                        >
                          Complete
                        </button>

                        <button
                          type="button"
                          className="btn-secondary !min-h-9 !px-3"
                          disabled={busy}
                          onClick={() => updateStatus(reservation, 'no_show')}
                        >
                          No-show
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Table>

            <div className="flex items-center justify-between border-t border-line p-4">
              <p className="text-xs text-muted">
                Page {data.page} · {data.total} reservations
              </p>

              <div className="flex gap-2">
                <button
                  className="btn-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <button
                  className="btn-secondary"
                  disabled={page * data.limit >= data.total}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
