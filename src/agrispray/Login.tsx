import { useState } from 'react'
import toast from 'react-hot-toast'
import { supabase } from './lib/db'
import { Btn, Field, inputCls } from './components/ui'

/** Sign in with a mobile number and the code sent by SMS. */
export default function Login() {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const e164 = '+91' + phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')

  async function send() {
    if (!/^\+91[6-9]\d{9}$/.test(e164)) return toast.error('Enter a 10-digit Indian mobile number')
    setBusy(true)
    const { error } = await supabase.auth.signInWithOtp({ phone: e164 })
    setBusy(false)
    if (error) return toast.error(error.message)
    setSent(true); toast.success('Code sent by SMS')
  }
  async function verify() {
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ phone: e164, token: code.trim(), type: 'sms' })
    setBusy(false)
    if (error) return toast.error(error.message)
    if (consent) localStorage.setItem('agrispray_consent', new Date().toISOString())
  }

  return <div className="min-h-screen flex items-center justify-center px-4 bg-slate-50">
    <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-card">
      <img src="/quickforgelabs2.png" alt="QuickForge Labs" className="h-9 mb-4" />
      <h1 className="font-display text-2xl font-bold text-slate-800">AgriSpray</h1>
      <p className="text-sm text-slate-500 mb-5">Crop-targeted spraying for sugarcane. Sign in with your mobile number.</p>
      {!sent ? <div className="space-y-4">
        <Field label="Mobile number">
          <div className="flex gap-2">
            <span className={`${inputCls} !w-16 flex items-center justify-center bg-slate-50`}>+91</span>
            <input className={inputCls} inputMode="numeric" autoComplete="tel-national" value={phone}
              onChange={(e) => setPhone(e.target.value)} placeholder="98xxxxxxxx" />
          </div>
        </Field>
        <label className="flex gap-2 text-xs text-slate-600">
          <input type="checkbox" className="mt-0.5 h-5 w-5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I agree that the bot records its location and a forward-facing video during work on my farm, kept as described in the privacy notice.</span>
        </label>
        <Btn onClick={send} busy={busy} disabled={!consent} className="w-full">Send code</Btn>
      </div> : <div className="space-y-4">
        <Field label={`Code sent to ${e164}`}>
          <input className={inputCls} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Btn onClick={verify} busy={busy} className="w-full">Sign in</Btn>
        <button onClick={() => setSent(false)} className="text-sm text-slate-500 w-full">Change number</button>
      </div>}
    </div>
  </div>
}
