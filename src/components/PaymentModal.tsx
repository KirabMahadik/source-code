import React, { useState } from 'react';
import { CreditCard, Landmark, Loader2, ShieldCheck, Smartphone, X } from 'lucide-react';
import { BusService, PaymentMethod } from '../types/travel';
import { isValidEmailText, isValidPhoneText } from '../lib/validation';

interface PaymentModalProps {
  service: BusService;
  originCity: string;
  destinationCity: string;
  travelDate: string;
  selectedSeats: string[];
  boardingOptions: string[];
  droppingOptions: string[];
  defaultName: string;
  defaultEmail: string;
  defaultPhone: string;
  startAddress: string;
  onClose: () => void;
  onConfirmPayment: (details: {
    passengerName: string;
    passengerPhone: string;
    passengerEmail: string;
    boardingPoint: string;
    droppingPoint: string;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;
}

const METHODS: Array<{ id: PaymentMethod; label: string; desc: string; icon: React.ReactNode }> = [
  { id: 'upi', label: 'UPI', desc: 'Instant app confirmation', icon: <Smartphone className="w-4 h-4" /> },
  { id: 'card', label: 'Card', desc: 'Debit or credit card', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'netbanking', label: 'Net Banking', desc: 'All major banks', icon: <Landmark className="w-4 h-4" /> },
];

export const PaymentModal: React.FC<PaymentModalProps> = ({
  service,
  originCity,
  destinationCity,
  travelDate,
  selectedSeats,
  boardingOptions,
  droppingOptions,
  defaultName,
  defaultEmail,
  defaultPhone,
  startAddress,
  onClose,
  onConfirmPayment,
}) => {
  const [passengerName, setPassengerName] = useState(defaultName);
  const [passengerPhone, setPassengerPhone] = useState(defaultPhone);
  const [passengerEmail, setPassengerEmail] = useState(defaultEmail);
  const [boardingPoint, setBoardingPoint] = useState(boardingOptions[0] || `${originCity} Central Bay`);
  const [droppingPoint, setDroppingPoint] = useState(droppingOptions[0] || `${destinationCity} Terminal`);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const totalAmount = service.farePerSeat * selectedSeats.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (passengerName.trim().length < 2) {
      setFormError('Enter the primary passenger name.');
      return;
    }
    if (!isValidPhoneText(passengerPhone)) {
      setFormError('Enter a valid mobile number (at least 6 digits) for departure reminders.');
      return;
    }
    if (!isValidEmailText(passengerEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmPayment({
        passengerName: passengerName.trim(),
        passengerPhone: passengerPhone.trim(),
        passengerEmail: passengerEmail.trim(),
        boardingPoint,
        droppingPoint,
        paymentMethod,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to complete booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl shadow-xl my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Passenger details & payment</h2>
            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
              {originCity} to {destinationCity} · {travelDate} · Bus{' '}
              <span className="font-mono font-medium text-slate-800">{service.busNumber}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Full name
                </label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label htmlFor="p-phone" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Mobile number (for reminders)
                </label>
                <input
                  id="p-phone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="p-email" className="block text-xs font-medium text-slate-600 mb-1.5">
                Email address
              </label>
              <input
                id="p-email"
                type="email"
                required
                value={passengerEmail}
                onChange={(e) => setPassengerEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-board" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Boarding point
                </label>
                <select
                  id="p-board"
                  value={boardingPoint}
                  onChange={(e) => setBoardingPoint(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {boardingOptions.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p-drop" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Dropping point
                </label>
                <select
                  id="p-drop"
                  value={droppingPoint}
                  onChange={(e) => setDroppingPoint(e.target.value)}
                  className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {droppingOptions.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {startAddress && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Saved starting location for 15-min pickup check:{' '}
                <span className="font-medium text-slate-800">{startAddress}</span>
              </p>
            )}

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">Payment method</span>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map((m) => {
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? 'border-blue-700 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="mb-1">{m.icon}</div>
                      <div className="text-xs font-semibold">{m.label}</div>
                      <div className="text-[11px] text-slate-500 leading-tight mt-0.5">{m.desc}</div>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'upi' && (
                <div className="mt-3">
                  <label htmlFor="p-upi" className="block text-xs text-slate-600 mb-1">
                    UPI ID (optional for demo checkout)
                  </label>
                  <input
                    id="p-upi"
                    type="text"
                    placeholder="name@upi"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full h-10 px-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              )}
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 bg-slate-50">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Fare summary</h3>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Operator</dt>
                  <dd className="text-slate-900 font-medium text-right">{service.operatorName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Bus number</dt>
                  <dd className="font-mono font-medium text-slate-900">{service.busNumber}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Seats ({selectedSeats.length})</dt>
                  <dd className="font-mono text-slate-900">{selectedSeats.join(', ')}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Base fare</dt>
                  <dd className="font-mono tabular-nums text-slate-900">₹{totalAmount}</dd>
                </div>
                <div className="flex justify-between gap-2 pt-3 border-t border-slate-200 text-base font-semibold">
                  <dt className="text-slate-900">Amount to pay</dt>
                  <dd className="font-mono tabular-nums text-slate-900">₹{totalAmount}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-start gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Instant simulated checkout — no real card is charged. Your reservation, bus number,
                  reminders, and live tracking link are saved immediately to your account.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submitting ? 'Confirming booking...' : `Pay ₹${totalAmount} & confirm seat`}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="w-full h-10 px-4 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                Back to seat selection
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
