'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Turnstile, TURNSTILE_SITE_KEY } from '@/components/account/Turnstile'
import { HexIcon } from '@/components/admit-one/hex-icon'
import { Film, Lock, Eye, EyeOff } from 'lucide-react'

export default function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)
  const router = useRouter()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captcha ?? undefined } })
    setCaptchaReset(k => k + 1)

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    // Any account can sign in, but only the admin role may enter the admin tools
    const { data: { user } } = await supabase.auth.getUser()
    const { data: role } = await supabase.from('user_roles').select('role').eq('user_id', user!.id).maybeSingle()
    if (role?.role !== 'admin') {
      await supabase.auth.signOut()
      setError("This account doesn't have admin access.")
      setLoading(false)
      return
    }

    router.push('/admin/add-review')
    router.refresh()
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4"><HexIcon icon={Lock} tone="gold" size="lg" /></div>
          <h1 className="font-display text-5xl font-black uppercase leading-none">Admin Login</h1>
          <p className="text-sm text-muted-foreground mt-1">Sign in to access review tools</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-muted-foreground mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-3 py-2.5"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-muted-foreground mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-3 py-2.5 pr-10"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="touch-target-lg absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="stock p-3 rounded-[10px] ring-2 ring-red-600/70 text-sm font-medium">
              {error}
            </div>
          )}

          <Turnstile onToken={setCaptcha} resetKey={captchaReset} />

          <button
            type="submit"
            disabled={loading || (!!TURNSTILE_SITE_KEY && !captcha)}
            className="w-full py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-ink font-semibold uppercase tracking-ticket text-sm rounded-md transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
            ) : (
              <>
                <Film className="w-4 h-4" />
                Sign In
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
