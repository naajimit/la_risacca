import { FormEvent, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SiteSettings } from '../types';
import { apiRequest } from '../lib/api';
import { safeHref } from '../lib/safeUrl';

interface ReservationsPageProps {
  settings: SiteSettings;
}

interface BookingReceipt {
  bookingRef: string;
  name: string;
  date: string;
  time: string;
  guests: number;
  status: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReservationsPage({ settings }: ReservationsPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [time, setTime] = useState('20:00');
  const [guests, setGuests] = useState('2');
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (!date) {
      setError('Please select a reservation date.');
      return;
    }
    if (!time) {
      setError('Please select a preferred time.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiRequest<BookingReceipt>('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          date,
          time,
          guests: Number(guests),
          specialRequests: specialRequests.trim(),
        }),
      });
      setReceipt(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit reservation right now. Please call us directly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F8F6] min-h-[70vh]">
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium text-[#525B63] mb-2">
            {settings.restaurantName} · Table Booking
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#181E24] leading-tight">
            {settings.reservationBannerTitle}
          </h1>
          <p className="text-base text-[#525B63] max-w-2xl mt-3 leading-relaxed">
            {settings.reservationBannerSubtitle}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7">
            {receipt ? (
              <div className="bg-white border border-[#DDE0DA] p-8 sm:p-10 space-y-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#445548] shrink-0 mt-1" />
                  <div>
                    <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
                      Reservation Request Received
                    </h2>
                    <p className="text-sm text-[#525B63] mt-1">
                      Thank you, {receipt.name}. Our team will review your booking and confirm
                      shortly.
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-y-4 gap-x-6 py-6 border-y border-[#DDE0DA] text-sm">
                  <div>
                    <dt className="text-xs text-[#525B63]">Booking Reference</dt>
                    <dd className="font-mono font-medium text-[#16425B] mt-0.5 tabular-nums">
                      {receipt.bookingRef}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525B63]">Status</dt>
                    <dd className="font-medium text-[#181E24] mt-0.5">Pending confirmation</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525B63]">Date</dt>
                    <dd className="font-mono text-[#181E24] mt-0.5 tabular-nums">{receipt.date}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525B63]">Time</dt>
                    <dd className="font-mono text-[#181E24] mt-0.5 tabular-nums">{receipt.time}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525B63]">Guests</dt>
                    <dd className="font-mono text-[#181E24] mt-0.5 tabular-nums">
                      {receipt.guests}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      setSpecialRequests('');
                    }}
                    className="px-6 py-3 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] transition-colors cursor-pointer"
                  >
                    Make Another Request
                  </button>
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="text-sm font-medium text-[#16425B] hover:text-[#0F2F42] tabular-nums"
                  >
                    Call {settings.phone}
                  </a>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white border border-[#DDE0DA] p-6 sm:p-10 space-y-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="res-name" className="block text-sm font-medium text-[#181E24] mb-1.5">
                      Full Name <span className="text-[#9B2C2C]">*</span>
                    </label>
                    <input
                      id="res-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B]"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-phone" className="block text-sm font-medium text-[#181E24] mb-1.5">
                      Phone Number <span className="text-[#9B2C2C]">*</span>
                    </label>
                    <input
                      id="res-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+39 ..."
                      className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="res-email" className="block text-sm font-medium text-[#181E24] mb-1.5">
                    Email Address <span className="text-xs font-normal text-[#525B63]">(Optional — for confirmation email)</span>
                  </label>
                  <input
                    id="res-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="res-date" className="block text-sm font-medium text-[#181E24] mb-1.5">
                      Date <span className="text-[#9B2C2C]">*</span>
                    </label>
                    <input
                      id="res-date"
                      type="date"
                      required
                      min={getTodayIso()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-time" className="block text-sm font-medium text-[#181E24] mb-1.5">
                      Time <span className="text-[#9B2C2C]">*</span>
                    </label>
                    <input
                      id="res-time"
                      type="time"
                      required
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-guests" className="block text-sm font-medium text-[#181E24] mb-1.5">
                      Number of Guests <span className="text-[#9B2C2C]">*</span>
                    </label>
                    <select
                      id="res-guests"
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B] tabular-nums"
                    >
                      {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={String(n)}>
                          {n} {n === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                      <option value="20">20 Guests</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="res-requests" className="block text-sm font-medium text-[#181E24] mb-1.5">
                    Special Requests
                  </label>
                  <textarea
                    id="res-requests"
                    rows={4}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Allergies, seating preference, or celebration notes"
                    className="w-full p-3.5 bg-[#F8F8F6] border border-[#DDE0DA] text-sm text-[#181E24] focus:outline-none focus:border-[#16425B] resize-y"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm text-[#9B2C2C] bg-[#FDF2F2] border border-[#F2C6C6] px-4 py-3">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 py-3.5 bg-[#16425B] text-white text-sm font-semibold hover:bg-[#0F2F42] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Request...' : 'Request Table Reservation'}
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 space-y-8">
            <div className="bg-white border border-[#DDE0DA] p-6 sm:p-8 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#181E24]">
                Direct Assistance
              </h2>
              <p className="text-sm text-[#525B63] leading-relaxed">
                For same-day seating or large group inquiries, feel free to reach the restaurant
                directly by phone or email.
              </p>
              <dl className="space-y-4 text-sm pt-2 border-t border-[#DDE0DA]">
                <div>
                  <dt className="text-xs text-[#525B63]">Phone</dt>
                  <dd className="mt-0.5">
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      className="font-medium text-[#16425B] hover:text-[#0F2F42] tabular-nums"
                    >
                      {settings.phone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#525B63]">Email</dt>
                  <dd className="mt-0.5">
                    <a
                      href={`mailto:${settings.email}`}
                      className="font-medium text-[#16425B] hover:text-[#0F2F42] break-all"
                    >
                      {settings.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#525B63]">Location</dt>
                  <dd className="mt-0.5 text-[#181E24]">
                    {settings.address}
                    <div className="mt-1">
                      <a
                        href={safeHref(settings.googleMapsUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#16425B] underline underline-offset-4 hover:text-[#0F2F42]"
                      >
                        Google Map
                      </a>
                    </div>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#525B63]">Average Price</dt>
                  <dd className="mt-0.5 text-[#181E24] tabular-nums">{settings.averagePrice}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
