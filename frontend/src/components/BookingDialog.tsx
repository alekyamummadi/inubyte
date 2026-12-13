import { FormEvent, useState } from 'react';
import { post } from '../api/client';

interface BookingEvent {
  id: string;
  name: string;
  ticketPrice: number | string;
  availableSeats: number;
}

export function BookingDialog({
  event,
  onClose,
  onBooked
}: {
  event: BookingEvent;
  onClose: () => void;
  onBooked: (tickets: number) => void;
}) {
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState('');

  async function submitBooking(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    setError('');
    const tickets = Number(quantity);
    try {
      await post(`/events/${event.id}/book`, { tickets });
      onBooked(tickets);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to book tickets');
    }
  }

  return (
    <div className="modal-backdrop">
      <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby={`booking-${event.id}`}>
        <h2 id={`booking-${event.id}`}>Book {event.name}</h2>
        <form onSubmit={submitBooking}>
          <label>
            Ticket quantity
            <input
              type="number"
              min="1"
              max={event.availableSeats}
              value={quantity}
              onChange={(change) => setQuantity(change.target.value)}
              required
            />
          </label>
          <p>Total: ${(Number(event.ticketPrice) * Number(quantity || 0)).toFixed(2)}</p>
          {error && <p className="error-message" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              Close
            </button>
            <button type="submit">Confirm booking</button>
          </div>
        </form>
      </section>
    </div>
  );
}
