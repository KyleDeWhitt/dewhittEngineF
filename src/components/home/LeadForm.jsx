import React, { useEffect, useRef, useState } from 'react';
import { getLeadSource } from '../../utils/leadSource';

// The homepage lead form: a free homepage preview for every contractor.
// Step 1 asks where they're starting (no website / has a website / just a question),
// step 2 asks only what that path needs, step 3 is how to reach them.
// Sends to POST /api/leads (dewhittEngineB/routes/leadRoutes.js); the path and field
// names must match that file.
const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/leads`;
const PHONE = '971-888-3720';
const PHONE_HREF = 'tel:+19718883720';


// The backend is on Render's free plan, which sleeps when idle and can take up to a minute
// to wake. So: wake it as soon as the form loads, wait long enough, and tell people why.
const SEND_TIMEOUT_MS = 70000;
const SLOW_NOTICE_MS = 6000;

const PATHS = [
  { value: 'no-site', short: 'No website yet', title: 'I don’t have a website yet', sub: 'We’ll design your first homepage, free.' },
  { value: 'has-site', short: 'Redesign', title: 'I have one, but it’s not bringing in work', sub: 'We’ll redesign your homepage, free, and show you what’s costing you calls.' },
  { value: 'question', short: 'Question', title: 'I just have a question', sub: 'Ask anything. We’ll answer in plain English.' },
];

const FOUND_VIA = ['Word of mouth', 'Google listing', 'Facebook', 'Nextdoor', 'Yelp or Angi', 'Truck or yard signs'];
const PROBLEMS = ['Not getting calls from it', 'Looks outdated', 'Hard to find on Google', 'Slow or broken on phones', 'Not sure, want a second opinion'];
const CONTACTS = [
  { value: 'text', label: 'Text me' },
  { value: 'call', label: 'Call me' },
  { value: 'email', label: 'Email me' },
];

const EMPTY = {
  path: '',
  business: '',
  trade: '',
  serviceArea: '',
  foundVia: [],
  website: '',
  problems: [],
  message: '',
  name: '',
  phone: '',
  email: '',
  preferredContact: 'text',
  faxNumber: '', // honeypot: hidden from people, bots fill it in
};

// Which step each field lives on, so a server error can send people back to it.
const FIELD_STEP = { path: 1, business: 2, trade: 2, serviceArea: 2, website: 2, problems: 2, foundVia: 2, name: 3, phone: 3, email: 3, preferredContact: 3 };

function requiredErrors(step, v) {
  const e = {};
  if (step === 2) {
    if (v.path === 'no-site') {
      if (!v.business.trim()) e.business = 'Please enter your business name';
      if (!v.trade.trim()) e.trade = 'Please tell us what kind of work you do';
    }
    if (v.path === 'has-site' && !v.website.trim()) e.website = 'Please enter your website address';
    if (v.path === 'question' && !v.message.trim()) e.message = 'Please type your question';
  }
  if (step === 3) {
    if (!v.name.trim()) e.name = 'Please enter your name';
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Please enter a valid email';
    if (v.preferredContact !== 'email' && v.phone.replace(/\D/g, '').length < 7) e.phone = 'Please enter a phone number we can call or text';
  }
  return e;
}

// "Tuesday, Dec 2": two business days from now, for the thank-you message.
function inTwoBusinessDays() {
  const d = new Date();
  let added = 0;
  while (added < 2) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) added += 1;
  }
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

const LeadForm = () => {
  const [values, setValues] = useState(EMPTY);
  const [step, setStep] = useState(1);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [sent, setSent] = useState(null);
  const [slow, setSlow] = useState(false);
  const headingRef = useRef(null);
  const cardRef = useRef(null);
  const moved = useRef(false);

  // Wake the server now, so it's ready by the time someone finishes typing.
  useEffect(() => {
    fetch(`${API_URL}/ping`).catch(() => {});
  }, []);

  // On each new step, move focus to its heading (screen readers announce it)
  // and bring the top of the card into view on phones.
  useEffect(() => {
    if (!moved.current) { moved.current = true; return; }
    headingRef.current?.focus({ preventScroll: true });
    const top = cardRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 70) cardRef.current.scrollIntoView({ block: 'start' });
  }, [step, status]);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setFieldErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  };
  const onChange = (event) => set(event.target.name, event.target.value);
  const toggle = (name, item) =>
    set(name, values[name].includes(item) ? values[name].filter((x) => x !== item) : [...values[name], item]);

  const choosePath = (path) => {
    set('path', path);
    setErrorMsg('');
    setStep(2);
  };

  const next = (event) => {
    event.preventDefault();
    const errs = requiredErrors(step, values);
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      document.getElementById(`lead-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    if (step === 2) setStep(3);
    else submit();
  };

  const submit = async () => {
    if (status === 'sending') return;
    setStatus('sending');
    setFieldErrors({});
    setErrorMsg('');
    setSlow(false);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_NOTICE_MS);
    const payload = {
      ...getLeadSource(),
      ...values,
      foundVia: values.foundVia.join(', '),
      problems: values.problems.join(', '),
      source: 'home',
    };
    // Only send what belongs to the chosen path
    if (values.path !== 'no-site') { payload.trade = ''; payload.serviceArea = ''; payload.foundVia = ''; }
    if (values.path !== 'has-site') { payload.website = ''; payload.problems = ''; }
    if (values.path === 'question') payload.business = '';

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setSent({
          first: values.name.trim().split(/\s+/)[0],
          path: values.path,
          contact: values.preferredContact,
          phone: values.phone.trim(),
          email: values.email.trim(),
          due: inTwoBusinessDays(),
        });
        setValues(EMPTY);
        setStep(1);
        setStatus('sent');
        return;
      }

      if (response.status === 400 && Array.isArray(data.errors)) {
        const byField = {};
        data.errors.forEach((item) => { if (!byField[item.field]) byField[item.field] = item.message; });
        setFieldErrors(byField);
        const earliest = Math.min(...Object.keys(byField).map((f) => FIELD_STEP[f] || 3));
        setStep(earliest);
        setErrorMsg('Please fix the highlighted fields.');
      } else {
        setErrorMsg(data.message || 'Something went wrong. Please try again, or call or text us.');
      }
      setStatus('error');
    } catch {
      setErrorMsg('We couldn’t reach our server. Please try again, or call or text us instead.');
      setStatus('error');
    } finally {
      clearTimeout(timer);
      clearTimeout(slowTimer);
      setSlow(false);
    }
  };

  const fieldProps = (name) => ({
    id: `lead-${name}`,
    name,
    value: values[name],
    onChange,
    'aria-invalid': fieldErrors[name] ? 'true' : undefined,
    'aria-describedby': fieldErrors[name] ? `lead-${name}-error` : undefined,
  });
  const fieldError = (name) =>
    fieldErrors[name] ? <span className="lead-error" id={`lead-${name}-error`}>{fieldErrors[name]}</span> : null;
  const req = <span className="lead-req" aria-hidden="true">*</span>;
  const opt = <span className="lead-optional">(optional)</span>;

  const pills = (name, items, legend) => (
    <fieldset className="lead-field lead-pills">
      <legend>{legend} {opt}</legend>
      <div>
        {items.map((item) => (
          <label key={item} className={values[name].includes(item) ? 'is-on' : ''}>
            <input type="checkbox" checked={values[name].includes(item)} onChange={() => toggle(name, item)} />
            {item}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const pathInfo = PATHS.find((p) => p.value === values.path);
  const submitLabel = values.path === 'question' ? 'Send my question' : values.path === 'has-site' ? 'Send me my redesign preview' : 'Send me my free preview';

  let body;
  if (status === 'sent' && sent) {
    const how = sent.contact === 'text' ? `text you at ${sent.phone}` : sent.contact === 'call' ? `call you at ${sent.phone}` : `email you at ${sent.email}`;
    body = (
      <div className="lead-done" role="status">
        <h3 ref={headingRef} tabIndex={-1}>Got it{sent.first ? `, ${sent.first}` : ''}.</h3>
        {sent.path === 'question' ? (
          <p>We’ll {how} within one business day.</p>
        ) : (
          <p>Your {sent.path === 'has-site' ? 'redesign preview' : 'homepage preview'} is in the works. Look for it by <strong>{sent.due}</strong>. We’ll {how} when it’s ready.</p>
        )}
        <p>We also sent a confirmation to {sent.email}. Can’t wait? Call or text <a href={PHONE_HREF}>{PHONE}</a>.</p>
        <button type="button" className="lead-link" onClick={() => { setSent(null); setStatus('idle'); }}>Send another request</button>
      </div>
    );
  } else if (step === 1) {
    body = (
      <fieldset className="lead-step">
        <legend ref={headingRef} tabIndex={-1} className="lead-q">Where are you starting?</legend>
        <div className="lead-paths">
          {PATHS.map((p) => (
            <button key={p.value} type="button" className="lead-path" onClick={() => choosePath(p.value)}>
              <strong>{p.title}</strong>
              <span>{p.sub}</span>
            </button>
          ))}
        </div>
      </fieldset>
    );
  } else {
    body = (
      <form onSubmit={next} noValidate>
        <h3 ref={headingRef} tabIndex={-1} className="lead-q">
          {step === 3 ? 'How should we reach you?' : values.path === 'no-site' ? 'Tell us about your business' : values.path === 'has-site' ? 'Tell us about your website' : 'What’s your question?'}
        </h3>

        {step === 2 && values.path === 'no-site' && (
          <>
            <div className="lead-field">
              <label htmlFor="lead-business">Business name {req}</label>
              <input {...fieldProps('business')} type="text" autoComplete="organization" maxLength={150} />
              {fieldError('business')}
            </div>
            <div className="lead-field">
              <label htmlFor="lead-trade">What kind of work do you do? {req}</label>
              <input {...fieldProps('trade')} type="text" maxLength={80} placeholder="Roofing, remodels, landscaping…" />
              {fieldError('trade')}
            </div>
            <div className="lead-field">
              <label htmlFor="lead-serviceArea">Where do you work? {opt}</label>
              <input {...fieldProps('serviceArea')} type="text" maxLength={120} placeholder="Towns or areas you cover" />
            </div>
            {pills('foundVia', FOUND_VIA, 'How do customers find you now?')}
          </>
        )}

        {step === 2 && values.path === 'has-site' && (
          <>
            <div className="lead-field">
              <label htmlFor="lead-website">Your website {req}</label>
              <input {...fieldProps('website')} type="text" inputMode="url" autoComplete="url" maxLength={200} placeholder="yourbusiness.com" />
              {fieldError('website')}
            </div>
            <div className="lead-field">
              <label htmlFor="lead-business">Business name {opt}</label>
              <input {...fieldProps('business')} type="text" autoComplete="organization" maxLength={150} />
            </div>
            {pills('problems', PROBLEMS, 'What’s wrong with it?')}
          </>
        )}

        {step === 2 && values.path === 'question' && (
          <div className="lead-field">
            <label htmlFor="lead-message">Your question {req}</label>
            <textarea {...fieldProps('message')} rows={5} maxLength={2000} />
            {fieldError('message')}
          </div>
        )}

        {step === 3 && (
          <>
            <div className="lead-field">
              <label htmlFor="lead-name">Your name {req}</label>
              <input {...fieldProps('name')} type="text" autoComplete="name" maxLength={100} />
              {fieldError('name')}
            </div>
            <fieldset className="lead-field lead-contact">
              <legend>Best way to reach you</legend>
              <div>
                {CONTACTS.map((c) => (
                  <label key={c.value} className={values.preferredContact === c.value ? 'is-on' : ''}>
                    <input type="radio" name="preferredContact" value={c.value} checked={values.preferredContact === c.value} onChange={onChange} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="lead-field">
              <label htmlFor="lead-phone">Phone {values.preferredContact === 'email' ? opt : req}</label>
              <input {...fieldProps('phone')} type="tel" autoComplete="tel" inputMode="tel" maxLength={30} />
              {fieldError('phone')}
            </div>
            <div className="lead-field">
              <label htmlFor="lead-email">Email {req}</label>
              <input {...fieldProps('email')} type="email" autoComplete="email" maxLength={254} />
              <span className="lead-hint">We send your {values.path === 'question' ? 'answer' : 'preview link'} and a confirmation here.</span>
              {fieldError('email')}
            </div>
            {values.path !== 'question' && (
              <div className="lead-field">
                <label htmlFor="lead-message">Anything else? {opt}</label>
                <textarea {...fieldProps('message')} rows={3} maxLength={2000} placeholder="A site you like, colors, what makes you different…" />
              </div>
            )}
          </>
        )}

        {/* Honeypot: invisible to people, tempting to bots. */}
        <div className="lead-hp" aria-hidden="true">
          <label htmlFor="lead-fax">Fax</label>
          <input id="lead-fax" name="faxNumber" type="text" tabIndex={-1} autoComplete="off" value={values.faxNumber} onChange={onChange} />
        </div>

        {status === 'sending' && slow && (
          <p className="lead-slow" role="status">Still sending. Our server takes up to a minute to wake up the first time, so please keep this page open.</p>
        )}
        {status === 'error' && errorMsg && <p className="lead-alert" role="alert">{errorMsg}</p>}

        <div className="lead-actions">
          <button type="button" className="lead-link" onClick={() => { setStep(step - 1); setErrorMsg(''); }}>&larr; Back</button>
          <button type="submit" className="btn btn-gold lead-submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : step === 2 ? 'Next' : submitLabel}
          </button>
        </div>
      </form>
    );
  }

  return (
    <section className="lead" id="contact" aria-labelledby="lead-title">
      <div className="lead-copy">
        <h2 id="lead-title">We’ll design your new homepage free. You only pay if you want it.</h2>
        <p className="lead-talk">
          Rather talk? <a href={PHONE_HREF}>Call or text {PHONE}</a>
        </p>
      </div>

      <div className="lead-card" ref={cardRef}>
        {status !== 'sent' && (
          <div className="lead-progress">
            <span>Step {step} of 3{pathInfo && step > 1 ? ` · ${pathInfo.short}` : ''}</span>
            <span className="lead-bar" aria-hidden="true"><i style={{ width: `${(step / 3) * 100}%` }} /></span>
          </div>
        )}
        {body}
      </div>
    </section>
  );
};

export default LeadForm;
