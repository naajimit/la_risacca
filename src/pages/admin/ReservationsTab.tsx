import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, Search, Trash2, X } from 'lucide-react';
import { Reservation, ReservationStatus } from '../../types';
import { apiRequest, downloadReservationsCsv } from '../../lib/api';

interface ReservationsTabProps {
  authToken: string;
  onUnauthorized: () => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
  onStatsChange: () => void;
}

const STATUS_STYLE: Record<ReservationStatus, string> = {
  pending: 'text-[#92400E]',
  confirmed: 'text-[#166534]',
  rejected: 'text-[#991B1B]',
};

export function ReservationsTab({
  authToken,
  onUnauthorized,
  onToast,
  onStatsChange,
}: ReservationsTabProps) {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Reservation | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notifyGuest, setNotifyGuest] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const hasMountedRef = useRef(false);

  const load = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const data = await apiRequest<Reservation[]>(
        `/api/admin/reservations?${qs.toString()}`,
        { auth: true, token: authToken }
      );
      setRows(data);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      const message = e.message || 'Unable to load reservations.';
      console.error('[ReservationsTab] Failed to load reservations:', err);
      setLoadError(message);
      onToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, statusFilter, search, onUnauthorized, onToast]);

  useEffect(() => {
    if (!authToken) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      void load();
      return;
    }
    const timer = setTimeout(() => {
      void load();
    }, 180);
    return () => clearTimeout(timer);
  }, [authToken, load]);

  const updateStatus = async (
    row: Reservation,
    status: ReservationStatus,
    adminNotes?: string
  ) => {
    setBusyId(row.id);
    try {
      const updated = await apiRequest<Reservation>(`/api/admin/reservations/${row.id}`, {
        method: 'PATCH',
        auth: true,
        token: authToken,
        body: JSON.stringify({
          status,
          adminNotes: adminNotes ?? row.adminNotes,
          notifyGuest: notifyGuest && Boolean(row.email),
        }),
      });
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
      if (selected?.id === row.id) setSelected(updated);
      onStatsChange();
      const extra =
        updated.guestNotified ? ' Guest email sent.' : '';
      onToast(`Reservation ${row.bookingRef} marked ${status}.${extra}`);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      console.error('[ReservationsTab] Failed to update reservation:', err);
      onToast(e.message || 'Update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (row: Reservation) => {
    setBusyId(row.id);
    try {
      await apiRequest(`/api/admin/reservations/${row.id}`, {
        method: 'DELETE',
        auth: true,
        token: authToken,
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      if (selected?.id === row.id) setSelected(null);
      onStatsChange();
      onToast(`Reservation ${row.bookingRef} deleted.`);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      console.error('[ReservationsTab] Failed to delete reservation:', err);
      onToast(e.message || 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const resendOwnerEmail = async (row: Reservation) => {
    setBusyId(row.id);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/admin/reservations/${row.id}/resend-email`,
        {
          method: 'POST',
          auth: true,
          token: authToken,
        }
      );
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, emailSent: true, emailError: '' } : r))
      );
      if (selected?.id === row.id) {
        setSelected({ ...selected, emailSent: true, emailError: '' });
      }
      onToast(res.message || 'Owner notification email sent.');
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      console.error('[ReservationsTab] Failed to resend owner email:', err);
      const msg = e.message || 'Failed to resend email';
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, emailSent: false, emailError: msg } : r))
      );
      if (selected?.id === row.id) {
        setSelected({ ...selected, emailSent: false, emailError: msg });
      }
      onToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadReservationsCsv(authToken);
      onToast('Reservation CSV downloaded.');
    } catch (err) {
      console.error('[ReservationsTab] Failed to export CSV:', err);
      onToast(err instanceof Error ? err.message : 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
            Reservations
          </h2>
          <p className="text-sm text-[#525B63]">
            Review booking requests, confirm or reject tables, and export history.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DDE0DA] bg-white text-sm font-medium text-[#181E24] hover:border-[#16425B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#DDE0DA] p-4">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {(['all', 'pending', 'confirmed', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#16425B] text-white'
                  : 'bg-[#F0F1EE] text-[#181E24] hover:bg-[#E2E5DF]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#525B63] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, ref..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8F8F6] border border-[#DDE0DA] focus:outline-none focus:border-[#16425B]"
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-[#525B63] cursor-pointer">
        <input
          type="checkbox"
          checked={notifyGuest}
          onChange={(e) => setNotifyGuest(e.target.checked)}
          className="accent-[#16425B]"
        />
        Email guest automatically when confirming or rejecting (requires guest email & enabled Gmail SMTP)
      </label>

      {/* Table */}
      <div className="bg-white border border-[#DDE0DA] overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-10 w-full bg-[#F0F1EE]" />
            ))}
          </div>
        ) : loadError ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#991B1B]">{loadError}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-editorial text-2xl text-[#181E24]">No reservations found</p>
            <p className="text-sm text-[#525B63] mt-1">
              Bookings submitted from the public Reservations page will appear here.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDE0DA] bg-[#F8F8F6] text-xs font-medium text-[#525B63]">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Guest</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4 text-right">Guests</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE0DA]">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8F8F6]/70">
                  <td className="py-3 px-4 font-mono text-xs text-[#16425B] tabular-nums whitespace-nowrap">
                    {row.bookingRef}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(row);
                        setNotesDraft(row.adminNotes || '');
                      }}
                      className="text-left cursor-pointer"
                    >
                      <p className="font-medium text-[#181E24] hover:text-[#16425B]">{row.name}</p>
                      <p className="text-xs text-[#525B63] tabular-nums">{row.phone}</p>
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#181E24] tabular-nums whitespace-nowrap">
                    {row.date} · {row.time}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{row.guests}</td>
                  <td className={`py-3 px-4 text-xs font-semibold capitalize ${STATUS_STYLE[row.status]}`}>
                    {row.status}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      {row.status !== 'confirmed' && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => updateStatus(row, 'confirmed')}
                          title="Confirm reservation"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirm
                        </button>
                      )}
                      {row.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => updateStatus(row, 'rejected')}
                          title="Reject reservation"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#DDE0DA] text-[#991B1B] hover:bg-[#FDF2F2] disabled:opacity-50 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => remove(row)}
                        aria-label={`Delete reservation ${row.bookingRef}`}
                        className="p-1.5 text-[#525B63] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white border border-[#DDE0DA] w-full max-w-lg p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#16425B] tabular-nums">
                  {selected.bookingRef}
                </p>
                <h3 className="font-editorial text-3xl font-semibold text-[#181E24]">
                  {selected.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="p-1.5 text-[#525B63] hover:text-[#181E24] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm border-y border-[#DDE0DA] py-4">
              <div>
                <dt className="text-xs text-[#525B63]">Phone</dt>
                <dd className="tabular-nums mt-0.5">{selected.phone}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B63]">Email</dt>
                <dd className="mt-0.5 break-all">{selected.email || 'Not provided'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B63]">Date & Time</dt>
                <dd className="font-mono tabular-nums mt-0.5">
                  {selected.date} · {selected.time}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B63]">Guests</dt>
                <dd className="font-mono tabular-nums mt-0.5">{selected.guests}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#525B63]">Special Requests</dt>
                <dd className="mt-0.5 text-[#181E24]">{selected.specialRequests || 'None'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#525B63]">Status</dt>
                <dd className={`mt-0.5 font-semibold capitalize ${STATUS_STYLE[selected.status]}`}>
                  {selected.status} · Owner email alert: {selected.emailSent ? 'Sent' : 'Not sent'}
                </dd>
                {!selected.emailSent && selected.emailError && (
                  <p className="mt-1 text-xs text-[#991B1B] bg-[#FDF2F2] border border-[#F2C6C6] px-2.5 py-1.5">
                    {selected.emailError}
                  </p>
                )}
                {!selected.emailSent && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => void resendOwnerEmail(selected)}
                    className="mt-2 px-3 py-1 text-xs font-medium border border-[#DDE0DA] text-[#16425B] hover:border-[#16425B] disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === selected.id ? 'Sending...' : 'Retry Owner Email'}
                  </button>
                )}
              </div>
            </dl>

            <div>
              <label htmlFor="admin-res-notes" className="block text-xs font-medium text-[#525B63] mb-1.5">
                Owner Notes (optional, included in guest email)
              </label>
              <textarea
                id="admin-res-notes"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm focus:outline-none focus:border-[#16425B]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => updateStatus(selected, 'rejected', notesDraft)}
                className="px-4 py-2 text-xs font-medium border border-[#DDE0DA] text-[#991B1B] hover:bg-[#FDF2F2] cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => updateStatus(selected, 'pending', notesDraft)}
                className="px-4 py-2 text-xs font-medium border border-[#DDE0DA] text-[#181E24] hover:bg-[#F0F1EE] cursor-pointer"
              >
                Save Notes
              </button>
              <button
                type="button"
                onClick={() => updateStatus(selected, 'confirmed', notesDraft)}
                className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
              >
                Confirm Table
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
