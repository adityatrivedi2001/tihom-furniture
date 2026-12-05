/**
 * Enquiry / quote / contact form.
 *
 *  • Pre-fills from the URL (?type=&piece=&colour=&ref=) — product pages, catalogue
 *    tiles and category CTAs all link here with context — and shows the selection.
 *  • Delivery: if PUBLIC_ENQUIRY_ENDPOINT is set (Formspree, Basin, Getform, your
 *    own API…) the enquiry is POSTed as JSON. Otherwise it opens the visitor's
 *    email app with the enquiry fully written out to the TIHOM inbox, so the
 *    page works on a static host with zero backend.
 *  • Honeypot field for bots; inline validation with focus management.
 */
import { useEffect, useRef, useState } from 'react';
import { EASE, gsap, prefersReducedMotion, registerMotion } from '../lib/motion.js';
import { mailtoHref, telHref } from '../lib/product.js';
import { Magnetic, useIntroReveals, useIsoLayoutEffect } from './shared/motion-primitives.jsx';

const ENDPOINT = import.meta.env.PUBLIC_ENQUIRY_ENDPOINT;

const TYPES = [
  { id: 'sofas', label: 'Sofa' },
  { id: 'lounge-chairs', label: 'Lounge chair' },
  { id: 'modular', label: 'Modular seating' },
  { id: 'statement', label: 'Statement piece' },
  { id: 'custom', label: 'Something custom' },
];
const SPACES = ['Compact apartment', 'Open living room', 'Bedroom or study', 'Something else'];
const TIMELINES = ['As soon as possible', 'In 1–3 months', 'Later this year', 'Just exploring'];

const EMPTY = {
  types: [],
  piece: '',
  colour: '',
  ref: '',
  space: '',
  city: '',
  timeline: '',
  name: '',
  email: '',
  phone: '',
  message: '',
  company: '', // honeypot
};

function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Please tell us your name.';
  if (!f.email.trim()) e.email = 'We need an email address to reply.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'That email address doesn’t look complete.';
  if (f.phone.trim() && !/^\+?[\d\s()-]{8,}$/.test(f.phone.trim())) e.phone = 'Please check the phone number.';
  return e;
}

/* ─────────────────────────────── Inputs ─────────────────────────────── */

function Field({ id, label, value, onChange, error, as = 'input', type = 'text', autoComplete, rows, hint }) {
  const Tag = as;
  return (
    <div className="relative">
      <Tag
        id={id}
        name={id}
        type={as === 'input' ? type : undefined}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" "
        autoComplete={autoComplete}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className="peer block w-full resize-none border-0 border-b border-line bg-transparent px-0 pb-3 pt-7 text-[16px] text-ink outline-none transition-colors duration-500 placeholder:text-transparent aria-[invalid=true]:border-rust"
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-0 top-7 text-[15px] text-stone transition-[top,font-size,letter-spacing] duration-500 ease-tihom peer-focus:top-0 peer-focus:text-[10px] peer-focus:uppercase peer-focus:tracking-[0.22em] peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-[10px] peer-[:not(:placeholder-shown)]:uppercase peer-[:not(:placeholder-shown)]:tracking-[0.22em]"
      >
        {label}
      </label>
      {/* Focus underline draws from the left */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-ink transition-[scale] duration-700 ease-tihom peer-focus:scale-x-100" />
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-[12px] text-rust">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-2 text-[12px] text-stone">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Chips({ legend, options, isOn, onToggle }) {
  return (
    <fieldset>
      <legend className="mb-4 font-mono text-[10px] uppercase tracking-[0.22em] text-stone">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const id = typeof o === 'string' ? o : o.id;
          const label = typeof o === 'string' ? o : o.label;
          const on = isOn(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              data-cursor="link"
              onClick={() => onToggle(id)}
              className={`rounded-full border px-4 py-2.5 text-[13px] outline-none transition-[background-color,color,border-color] duration-500 ease-tihom focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                on ? 'border-ink bg-ink text-paper' : 'border-ink/20 text-ink/75 hover:border-ink hover:text-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Step({ n, title, children }) {
  return (
    <section data-fade className="grid gap-8 border-t border-line pt-8 md:grid-cols-[9rem_1fr]">
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-stone">
        <span className="text-ink">{n}</span> — {title}
      </p>
      <div className="space-y-8">{children}</div>
    </section>
  );
}

/* ─────────────────────────────── Form ─────────────────────────────── */

export default function EnquiryForm({ brand, catalog }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | sent-email | error
  const rootRef = useRef(null);
  const formRef = useRef(null);
  const doneRef = useRef(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  useIntroReveals(rootRef, { fadeDelay: 0.45 });

  /* Pre-fill from the page the visitor came from */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const type = q.get('type');
    setForm((f) => ({
      ...f,
      types: type && TYPES.some((t) => t.id === type) ? [type] : f.types,
      piece: q.get('piece') ?? f.piece,
      colour: q.get('colour') ?? f.colour,
      ref: q.get('ref') ?? f.ref,
    }));
  }, []);

  const selection = form.ref ? catalog[form.ref] : null;
  const hasSelection = Boolean(form.piece || selection);
  const selectionRef = useRef(null);

  /* The selection card mounts after the URL is read (post-hydration), so it
     gets its own entrance instead of the page-load [data-fade] pass. */
  useIsoLayoutEffect(() => {
    if (!hasSelection || !selectionRef.current || prefersReducedMotion()) return;
    registerMotion();
    const el = selectionRef.current;
    gsap
      .timeline({ delay: 0.5 })
      .fromTo(el, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: EASE.inOut, clearProps: 'clipPath' })
      .fromTo(el.querySelector('img'), { scale: 1.3 }, { scale: 1, duration: 1.6, ease: EASE.expo }, 0);
  }, [hasSelection]);

  /* Form ⇄ confirmation transition */
  useIsoLayoutEffect(() => {
    if (status !== 'sent' && status !== 'sent-email') return;
    if (prefersReducedMotion()) return void doneRef.current?.focus();
    registerMotion();
    const lines = doneRef.current.querySelectorAll('[data-done-line]');
    gsap
      .timeline()
      .fromTo(doneRef.current, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: EASE.inOut, clearProps: 'clipPath' })
      .fromTo(lines, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: EASE.out, stagger: 0.08 }, 0.35)
      .call(() => doneRef.current?.focus());
    window.__lenis?.scrollTo(rootRef.current, { offset: -120 });
  }, [status]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.company) return; // bot
    const errs = validate(form);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      const el = formRef.current.querySelector(`#${first}`);
      el?.focus();
      if (!prefersReducedMotion()) gsap.fromTo(el?.parentElement, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.35)' });
      return;
    }

    const typeLabels = form.types.map((id) => TYPES.find((t) => t.id === id)?.label).filter(Boolean);
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      looking_for: typeLabels.join(', '),
      piece: form.piece,
      colour: form.colour,
      reference: form.ref,
      space: form.space,
      timeline: form.timeline,
      message: form.message.trim(),
      page: window.location.href,
    };
    window.dataLayer?.push({ event: 'enquiry_submit', looking_for: payload.looking_for, reference: payload.reference, channel: ENDPOINT ? 'form' : 'email' });

    if (ENDPOINT) {
      setStatus('sending');
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(String(res.status));
        setStatus('sent');
      } catch {
        setStatus('error');
      }
      return;
    }

    const subject = `Enquiry — ${payload.piece || payload.looking_for || 'TIHOM Furniture'}${payload.name ? ` · ${payload.name}` : ''}`;
    const line = (label, v) => (v ? `${label}: ${v}` : null);
    const lines = [
      'Hello TIHOM,',
      '',
      line('Looking for', payload.looking_for),
      line('Piece', payload.piece),
      line('Fabric / colour', payload.colour),
      line('Reference', payload.reference),
      line('Space', payload.space),
      line('City', payload.city),
      line('Timeline', payload.timeline),
      payload.message ? `\n${payload.message}` : null,
      '',
      payload.name,
      payload.email,
      payload.phone || null,
    ].filter((l) => l !== null);
    window.location.href = mailtoHref(brand.email, subject, lines);
    setStatus('sent-email');
  };

  const firstName = form.name.trim().split(/\s+/)[0];
  const done = status === 'sent' || status === 'sent-email';

  return (
    <div ref={rootRef}>
      {done && (
        <div ref={doneRef} tabIndex={-1} className="rounded-sm bg-ink px-8 py-14 text-paper outline-none sm:px-12 sm:py-20">
          <p className="overflow-hidden font-mono text-[10px] uppercase tracking-[0.26em] text-paper/55">
            <span data-done-line className="block">{status === 'sent' ? 'Enquiry received' : 'One last step'}</span>
          </p>
          <h2 className="mt-6 overflow-hidden font-display text-[clamp(2.4rem,5vw,4.4rem)] font-light leading-[1]">
            <span data-done-line className="block">
              {status === 'sent' ? `Thank you${firstName ? `, ${firstName}` : ''}.` : `Almost there${firstName ? `, ${firstName}` : ''}.`}
            </span>
          </h2>
          <p className="mt-8 max-w-[46ch] overflow-hidden text-[15px] leading-[1.8] text-paper/75">
            <span data-done-line className="block">
              {status === 'sent'
                ? 'Your enquiry has reached TIHOM Furniture. A well-made piece begins with a conversation — this is the start of yours.'
                : `Your email app has opened with your enquiry written out. Press send and it reaches us at ${brand.email}.`}
            </span>
          </p>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 overflow-hidden text-[14px]">
            <span data-done-line className="flex flex-wrap gap-x-8 gap-y-3">
              <a href={`mailto:${brand.email}`} className="underline decoration-paper/30 underline-offset-4 hover:decoration-paper">{brand.email}</a>
              <a href={telHref(brand.phone)} className="underline decoration-paper/30 underline-offset-4 hover:decoration-paper">{brand.phone}</a>
              <button type="button" onClick={() => setStatus('idle')} className="text-paper/60 underline decoration-paper/20 underline-offset-4 hover:text-paper">
                Edit enquiry
              </button>
            </span>
          </div>
        </div>
      )}
      {/* Kept mounted (just hidden) so its revealed state survives "Edit enquiry" */}
      <form ref={formRef} onSubmit={onSubmit} noValidate hidden={done} className="space-y-14">
          {/* Selection carried over from a product / design page */}
          {hasSelection && (
            <div ref={selectionRef} className="flex items-center gap-5 rounded-sm bg-cream px-5 py-4">
              {selection?.image && (
                <img src={selection.image} alt="" className="size-20 shrink-0 rounded-sm object-cover sm:size-24" />
              )}
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Your selection</p>
                <p className="mt-1 truncate font-display text-2xl font-light">{form.piece || selection?.label}</p>
                <p className="mt-1 truncate text-[13px] text-stone">
                  {[form.colour, form.ref].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          )}

          <Step n="01" title="The piece">
            <Chips
              legend="What are you looking for?"
              options={TYPES}
              isOn={(id) => form.types.includes(id)}
              onToggle={(id) =>
                setForm((f) => ({ ...f, types: f.types.includes(id) ? f.types.filter((t) => t !== id) : [...f.types, id] }))
              }
            />
            <div className="grid gap-8 sm:grid-cols-2">
              <Field id="piece" label="Piece or design" value={form.piece} onChange={set('piece')} hint="E.g. Signature Lounge Chair, or a catalogue reference" />
              <Field id="colour" label="Fabric / colour" value={form.colour} onChange={set('colour')} />
            </div>
          </Step>

          <Step n="02" title="Your space">
            <Chips legend="Where will it live?" options={SPACES} isOn={(id) => form.space === id} onToggle={(id) => set('space')(form.space === id ? '' : id)} />
            <Field id="city" label="City" value={form.city} onChange={set('city')} autoComplete="address-level2" />
            <Chips legend="When do you need it?" options={TIMELINES} isOn={(id) => form.timeline === id} onToggle={(id) => set('timeline')(form.timeline === id ? '' : id)} />
          </Step>

          <Step n="03" title="About you">
            <Field id="name" label="Your name *" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
            <div className="grid gap-8 sm:grid-cols-2">
              <Field id="email" label="Email *" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
              <Field id="phone" label="Phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" hint="With country code, e.g. +91" />
            </div>
            <Field
              id="message"
              as="textarea"
              rows={4}
              label="Your space, your style, how you like to sit"
              value={form.message}
              onChange={set('message')}
            />
            {/* Honeypot — hidden from people, tempting to bots */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="company">Company</label>
              <input id="company" name="company" tabIndex={-1} autoComplete="off" value={form.company} onChange={(e) => set('company')(e.target.value)} />
            </div>
          </Step>

          <div data-fade className="flex flex-wrap items-center justify-between gap-6 border-t border-line pt-8">
            <p className="max-w-[40ch] text-[12px] leading-[1.7] text-stone">
              {ENDPOINT
                ? 'We only use your details to reply to this enquiry.'
                : 'Sending opens your email app with this enquiry written out — nothing is stored on this site.'}
            </p>
            <Magnetic strength={0.3} field={60}>
              <button
                type="submit"
                disabled={status === 'sending'}
                data-cursor="cta"
                data-cursor-label="Send"
                className="group relative isolate block overflow-hidden rounded-full bg-ink px-9 py-5 text-[13px] tracking-[0.02em] text-paper outline-none focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper disabled:opacity-60"
              >
                <span aria-hidden className="absolute inset-x-[-10%] bottom-0 -z-10 h-[220%] translate-y-full rounded-[50%] bg-taupe transition-[translate,border-radius] duration-[900ms] ease-tihom group-hover:translate-y-[30%] group-hover:rounded-none" />
                <span data-magnetic-inner className="relative flex items-center gap-3">
                  {status === 'sending' ? 'Sending…' : 'Send enquiry'}
                  <svg aria-hidden viewBox="0 0 24 24" className="size-4 transition-[rotate,translate] duration-700 ease-tihom group-hover:translate-x-1 group-hover:-rotate-45" fill="none" stroke="currentColor" strokeWidth="1.25">
                    <path d="M4 12h16m-6-6l6 6-6 6" />
                  </svg>
                </span>
              </button>
            </Magnetic>
          </div>

          {status === 'error' && (
            <p role="alert" className="rounded-sm border border-rust/30 bg-rust/5 px-5 py-4 text-[14px] text-rust">
              Something went wrong sending your enquiry. Please email{' '}
              <a className="underline" href={`mailto:${brand.email}`}>{brand.email}</a> or call{' '}
              <a className="underline" href={telHref(brand.phone)}>{brand.phone}</a>.
            </p>
          )}
      </form>
    </div>
  );
}
