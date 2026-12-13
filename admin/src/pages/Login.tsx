import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await api.post("/auth/admin/login", { email, password });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate("/");
    } catch (err: any) {
      setError(err.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[380px]">
        <div className="flex items-center gap-2.5 mb-8">
          <span className="w-8 h-8 rounded-lg bg-pine-700 flex items-center justify-center">
            <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M5 13v-1a7 7 0 0114 0v1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="3" y="13" width="4" height="6" rx="1.5" fill="currentColor" />
              <rect x="17" y="13" width="4" height="6" rx="1.5" fill="currentColor" />
            </svg>
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.01em] text-gray-900">SupportDesk</span>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-7">
          <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-gray-900">Sign in</h1>
          <p className="mt-1 mb-6 text-[13.5px] text-gray-500">Answer tickets and feedback from your apps.</p>

          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-brick-200 bg-brick-50 px-3.5 py-2.5 text-[13px] text-brick-700">{error}</p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-[13px] font-medium text-gray-700 mb-1.5">Email</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                required autoFocus autoComplete="username" placeholder="you@company.com"
                className="w-full h-10 rounded-lg border border-gray-300 px-3 text-[14px] focus:outline-none focus:border-pine-500 focus:ring-2 focus:ring-pine-500/15" />
            </div>
            <div>
              <label htmlFor="password" className="block text-[13px] font-medium text-gray-700 mb-1.5">Password</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                required autoComplete="current-password"
                className="w-full h-10 rounded-lg border border-gray-300 px-3 text-[14px] focus:outline-none focus:border-pine-500 focus:ring-2 focus:ring-pine-500/15" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full h-10 rounded-lg bg-pine-700 text-white text-[14px] font-medium hover:bg-pine-800 disabled:opacity-60">
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
