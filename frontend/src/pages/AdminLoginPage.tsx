import React, { useState } from "react";
import { Lock } from "lucide-react";
import { api } from "../services/api";

interface AdminLoginPageProps {
  onLoginSuccess: (token: string, user: { id: string; email: string; name: string; role: string }) => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState("admin@anvayasethu.org");
  const [password, setPassword] = useState("AnvayaSethu@2027");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminLogin(email, password);
      onLoginSuccess(res.access_token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm space-y-5 hc-card">
        <div className="w-12 h-12 rounded-2xl bg-[#0F4C5C]/10 text-[#0F4C5C] flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admin & Helpdesk Login</h2>
          <p className="text-xs text-slate-600 mt-1">
            Demo Admin: admin@anvayasethu.org / AnvayaSethu@2027
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full px-4 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full px-4 py-2.5 min-h-[48px] rounded-xl border border-slate-300 text-sm"
          />
          {error && <p className="text-xs text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 min-h-[48px] rounded-xl bg-[#0F4C5C] hover:bg-[#1B6B93] text-white font-semibold text-sm disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
};
