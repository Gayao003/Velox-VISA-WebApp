import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Fuel,
  Layers,
  ArrowLeftRight,
  BarChart3,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authService } from '../core/auth/authService';
import { isFirebaseConfigured } from '../core/auth/firebase';
import { Button } from '../core/ui/button';
import { useToast } from '../core/ui/toast';

type AuthMode = 'signin' | 'signup' | 'forgot';

const FEATURES = [
  { label: <>Deposit<br />Management</>, icon: Layers },
  { label: <>Reconciliation<br />&amp; Validation</>, icon: ArrowLeftRight },
  { label: <>Sales &amp;<br />Collection Reports</>, icon: BarChart3 },
  { label: <>Audit Trail<br />&amp; Control</>, icon: ShieldCheck },
];

export const LoginView: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem('trace-remembered-email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem('trace-remembered-email'));
    } catch {
      return false;
    }
  });
  const [logoError, setLogoError] = useState(false);

  const firebaseReady = isFirebaseConfigured();

  useEffect(() => {
    if (authService.isAuthenticated()) {
      navigate('/dashboard', { replace: true });
    }
    return authService.subscribe((session) => {
      if (session) navigate('/dashboard', { replace: true });
    });
  }, [navigate]);

  const clearMessages = () => {
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleGoogleLogin = async () => {
    clearMessages();
    setIsLoading(true);
    try {
      const res = await authService.signInWithGoogle();
      if (res.success) {
        toast('Signed in with Google', 'success');
        navigate('/dashboard', { replace: true });
      } else {
        setErrorMessage(res.error || 'Google Sign-In failed.');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Google Sign-In failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearMessages();
    setIsLoading(true);

    try {
      if (authMode === 'forgot') {
        const res = await authService.resetPassword(email.trim());
        if (res.success) setInfoMessage(res.message);
        else setErrorMessage(res.message);
        return;
      }

      if (authMode === 'signup') {
        const res = await authService.registerWithEmail(email.trim(), password, fullName.trim());
        if (res.success) {
          toast('Account created & signed in', 'success');
          navigate('/dashboard', { replace: true });
        } else {
          setErrorMessage(res.error || 'Registration failed.');
        }
        return;
      }

      const res = await authService.signInWithEmail(email.trim(), password);
      if (res.success) {
        try {
          if (rememberMe) window.localStorage.setItem('trace-remembered-email', email.trim());
          else window.localStorage.removeItem('trace-remembered-email');
        } catch {
          // Sign-in should still succeed when browser storage is unavailable.
        }
        toast('Signed in successfully', 'success');
        navigate('/dashboard', { replace: true });
      } else {
        setErrorMessage(res.error || 'Sign-in failed.');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to complete sign-in.');
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    clearMessages();
    setPassword('');
    setShowPassword(false);
  };

  const title = authMode === 'signup'
    ? 'Create TRACE Account'
    : authMode === 'forgot'
      ? 'Reset Password'
      : 'Sign In to TRACE';

  const subtitle = authMode === 'signup'
    ? 'Create your station operations account'
    : authMode === 'forgot'
      ? 'We will send a password reset link to your email'
      : 'Access the Station Operations Platform';

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#F4F8FC] font-sans text-[#0B2145] lg:flex">
      {/* Full-screen background artwork supplied for the TRACE login page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 hidden bg-no-repeat lg:block"
        style={{
          backgroundImage: "url('/trace-login-background.webp')",
          backgroundSize: '100% 100%',
          backgroundPosition: 'center',
        }}
      />
      {/* Left brand and product overview */}
      <section className="relative z-10 isolate hidden min-h-screen w-[54%] flex-col justify-between overflow-hidden bg-transparent px-12 py-12 text-white lg:flex xl:px-[7.2%]">

        {/* Top brand row */}
        <div className="relative z-10 flex items-center gap-5">
          {!logoError ? (
            <img
              src="/TRACE-Logo-White-Teal.png"
              alt="TRACE"
              onError={() => setLogoError(true)}
              className="h-[54px] w-[230px] shrink-0 object-contain object-left"
            />
          ) : (
            <div className="shrink-0 text-[42px] font-black leading-none tracking-[-0.075em] text-white">
              TR<span className="text-[#17D5D2]">A</span>CE
            </div>
          )}
          <div className="h-11 w-px shrink-0 bg-[#66DCE1]/80" />
          <p className="max-w-[250px] text-[15px] font-semibold leading-[1.22] text-white/95">
            Transaction Reconciliation,<br />
            Assurance &amp; Control Engine
          </p>
        </div>

        {/* Main message */}
        <div className="relative z-10 my-auto max-w-[650px] pb-8 pr-8 xl:pr-14">
          <h1 className="text-[40px] font-extrabold leading-[1.14] tracking-[-0.035em] xl:text-[48px]">
            Station Transaction
            <span className="mt-1 block text-[#13D7D5]">Operations Platform</span>
          </h1>
          <p className="mt-6 max-w-[570px] text-[18px] font-medium leading-[1.45] text-[#D9E8F7] xl:text-[20px]">
            Reconcile, validate, and control station transactions from collection to bank credit.
          </p>

          <div className="mt-12 grid max-w-[620px] grid-cols-4 gap-4">
            {FEATURES.map(({ label, icon: Icon }, index) => (
              <div key={index} className="flex min-w-0 flex-col items-center text-center">
                <div className="flex h-[64px] w-[64px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A4B7F]/85 text-[#DFFBFF] shadow-lg shadow-[#001A37]/20">
                  <Icon className="h-8 w-8 stroke-[1.8]" />
                </div>
                <p className="mt-3 text-[14px] font-semibold leading-[1.25] text-white/95">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

      </section>

      {/* Compact brand strip for mobile */}
      <div className="relative flex items-center gap-3 bg-gradient-to-r from-[#073F78] to-[#031D43] px-5 py-5 text-white lg:hidden">
        {!logoError ? (
          <img
            src="/TRACE-Logo-White-Teal.png"
            alt="TRACE"
            onError={() => setLogoError(true)}
            className="h-10 w-auto max-w-[150px] object-contain object-left"
          />
        ) : (
          <span className="text-3xl font-black tracking-[-0.075em]">TR<span className="text-[#17D5D2]">A</span>CE</span>
        )}
        <span className="h-8 w-px bg-[#66DCE1]/80" />
        <span className="text-[10px] font-semibold leading-tight text-white/90">
          Transaction Reconciliation,<br />Assurance &amp; Control Engine
        </span>
      </div>

      {/* Right sign-in area */}
      <main className="relative z-10 flex min-h-[calc(100vh-78px)] flex-1 items-center justify-center px-4 py-8 sm:px-8 lg:min-h-screen lg:px-10 xl:px-14">
        <div className="w-full max-w-[560px] rounded-[26px] border border-[#E8EEF5] bg-white px-6 py-8 shadow-[0_18px_55px_rgba(10,38,78,0.12)] sm:px-10 sm:py-10 lg:px-11 lg:py-11">
          <div className="mb-8 text-center">
            <h2 className="text-[29px] font-extrabold leading-tight tracking-[-0.035em] text-[#081D43] sm:text-[32px]">
              {title}
            </h2>
            <p className="mt-2 text-[14px] font-medium text-[#667085] sm:text-[15px]">
              {subtitle}
            </p>
          </div>

          {errorMessage && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13px] text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div role="status" className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-[13px] text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-5">
            {authMode === 'signup' && (
              <div>
                <label htmlFor="trace-fullname" className="mb-2 block text-[14px] font-bold text-[#13213A]">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#697586]" />
                  <input
                    id="trace-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Enter your full name"
                    required
                    className="h-[54px] w-full rounded-xl border border-[#D5D9E0] bg-white pl-12 pr-4 text-[15px] font-medium text-[#1E293B] outline-none transition placeholder:font-normal placeholder:text-[#8A94A5] focus:border-[#1477B8] focus:ring-4 focus:ring-[#1477B8]/10"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="trace-email" className="mb-2 block text-[14px] font-bold text-[#13213A]">
                {authMode === 'signin' ? 'Username' : 'Email Address'}
              </label>
              <div className="relative">
                {authMode === 'signin' ? (
                  <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#697586]" />
                ) : (
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#697586]" />
                )}
                <input
                  id="trace-email"
                  type={authMode === 'signin' ? 'text' : 'email'}
                  autoComplete={authMode === 'signin' ? 'username' : 'email'}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={authMode === 'signin' ? 'Enter your username' : 'Enter your email address'}
                  required
                  className="h-[54px] w-full rounded-xl border border-[#D5D9E0] bg-white pl-12 pr-4 text-[15px] font-medium text-[#1E293B] outline-none transition placeholder:font-normal placeholder:text-[#8A94A5] focus:border-[#1477B8] focus:ring-4 focus:ring-[#1477B8]/10"
                />
              </div>
            </div>

            {authMode !== 'forgot' && (
              <div>
                <label htmlFor="trace-password" className="mb-2 block text-[14px] font-bold text-[#13213A]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#697586]" />
                  <input
                    id="trace-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    required
                    className="h-[54px] w-full rounded-xl border border-[#D5D9E0] bg-white pl-12 pr-12 text-[15px] font-medium text-[#1E293B] outline-none transition placeholder:font-normal placeholder:text-[#8A94A5] focus:border-[#1477B8] focus:ring-4 focus:ring-[#1477B8]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#687587] transition hover:text-[#0B4F83]"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
            )}

            {authMode === 'signin' && (
              <div className="-mt-1 flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#465367]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="h-5 w-5 rounded border-[#AAB4C2] accent-[#0A548A]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-[13px] font-semibold text-[#075B9B] transition hover:text-[#043D70] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              className="!mt-7 !h-[56px] w-full justify-center !rounded-xl !bg-gradient-to-r !from-[#087FC3] !to-[#063B70] text-[15px] font-bold text-white shadow-md shadow-[#075B9B]/20 transition hover:!brightness-105"
            >
              <span>
                {authMode === 'signup'
                  ? 'Create Account'
                  : authMode === 'forgot'
                    ? 'Send Reset Link'
                    : 'Sign In'}
              </span>
            </Button>
          </form>

          {authMode !== 'forgot' && (
            <>
              <div className="my-7 flex items-center gap-4">
                <span className="h-px flex-1 bg-[#E1E5EB]" />
                <span className="text-[13px] font-medium text-[#7B8493]">or</span>
                <span className="h-px flex-1 bg-[#E1E5EB]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="flex h-[56px] w-full items-center justify-center gap-3 rounded-xl border border-[#AAB3C0] bg-white px-4 text-[14px] font-bold text-[#182238] transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          <div className="mt-7 text-center text-[13px] text-[#687487]">
            {authMode === 'signin' ? (
              <>
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => switchMode('signup')} className="font-bold text-[#075B9B] hover:underline">
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => switchMode('signin')} className="font-bold text-[#075B9B] hover:underline">
                  Back to Sign in
                </button>
              </>
            )}
          </div>

          <div className="mt-7 flex items-center justify-center gap-2 border-t border-[#EDF0F4] pt-4 text-[11px] text-[#7A8494]">
            <CheckCircle2 className={`h-3.5 w-3.5 ${firebaseReady ? 'text-emerald-600' : 'text-amber-500'}`} />
            <span>{firebaseReady ? 'Secure access to TRACE Station Operations' : 'Firebase configuration required'}</span>
          </div>
        </div>
      </main>
    </div>
  );
};
