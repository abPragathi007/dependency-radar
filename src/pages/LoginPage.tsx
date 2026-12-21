import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Radar, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { ErrorBanner, inputClass, labelClass, primaryBtnClass, secondaryBtnClass } from '../components/ui';

export function LoginPage() {
  const { login, launchDemo } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in. Check your credentials and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await launchDemo();
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to start the demonstration workspace.'));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#0B1020] text-[#F8FAFC]">
      {/* Left visual panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 border-r border-[#1F2C44] overflow-hidden">
        <img
          src="/src/assets/images/auth_topology_bg_1797838305934.jpg"
          alt="Interconnected infrastructure dependency nodes"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B1020] via-[#0B1020]/55 to-[#0B1020]/40"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <Radar className="h-5 w-5 text-[#22D3C5]" />
          <span className="font-[Plus_Jakarta_Sans] text-lg font-semibold tracking-tight">
            Dependency Radar
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-[#F8FAFC]">
            See how one outage ripples through your stack.
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            Register infrastructure components, map directed dependencies, run reverse-BFS failure
            simulations, and prioritize mitigation work before an incident hits production.
          </p>
          <div className="flex items-center gap-2 text-xs text-[#94A3B8] pt-2">
            <span>Manual dependency registry</span>
            <span aria-hidden="true">·</span>
            <span>Explainable risk scoring</span>
            <span aria-hidden="true">·</span>
            <span>SPOF analysis</span>
          </div>
        </div>
      </div>

      {/* Right auth form */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center gap-2 lg:hidden mb-8">
            <Radar className="h-5 w-5 text-[#22D3C5]" />
            <span className="font-[Plus_Jakarta_Sans] text-lg font-semibold tracking-tight">
              Dependency Radar
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">Sign in</h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Access your organization workspace and dependency graph.
          </p>

          {error && (
            <div className="mt-5">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className={labelClass}>
                Work email <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="login-password" className={labelClass}>
                Password <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={inputClass}
              />
            </div>

            <button type="submit" disabled={submitting || demoLoading} className={`${primaryBtnClass} w-full`}>
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
            <div className="h-px flex-1 bg-[#1F2C44]" />
            <span>or explore sample data</span>
            <div className="h-px flex-1 bg-[#1F2C44]" />
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={submitting || demoLoading}
            className={`${secondaryBtnClass} w-full`}
          >
            {demoLoading ? 'Loading TechNova demo...' : 'Explore Demo Workspace'}
          </button>
          <p className="mt-2 text-center text-xs text-[#64748B]">
            Opens an isolated TechNova E-Commerce workspace with 12 components, 11 dependencies, 3 simulations, and a guided tour.
          </p>

          <p className="mt-8 text-center text-sm text-[#94A3B8]">
            New to Dependency Radar?{' '}
            <Link to="/register" className="font-medium text-[#22D3C5] hover:underline">
              Create workspace
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
