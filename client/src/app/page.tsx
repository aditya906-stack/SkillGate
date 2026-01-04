'use client';
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { isAuthenticated, user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [loading, isAuthenticated, router]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <div className="mx-auto max-w-5xl text-center">
            <div className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 shadow-sm">
              Verified Skills, Candidate-First
            </div>
            <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900">
              SkillGate
            </h1>
            <p className="mt-4 text-lg text-gray-600">
              Verify real skills, grow through guided reattempts, and become job‑ready. No resumes—just proof of ability.
            </p>
            {!loading && !isAuthenticated && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <Link
                  href="/register"
                  className="rounded-lg bg-indigo-600 px-6 py-3 text-white font-medium shadow-lg shadow-indigo-600/30 hover:shadow-xl hover:bg-indigo-700 transition"
                >
                  Get Started
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg px-6 py-3 text-indigo-700 font-medium bg-white shadow-md hover:shadow-lg border border-indigo-100 transition"
                >
                  Login
                </Link>
              </div>
            )}
            {!loading && isAuthenticated && (
              <div className="mt-8 flex items-center justify-center">
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-indigo-600 px-6 py-3 text-white font-medium shadow-lg shadow-indigo-600/30 hover:shadow-xl hover:bg-indigo-700 transition"
                >
                  Go to Dashboard
                </Link>
              </div>
            )}
            {user && (
              <p className="mt-3 text-sm text-gray-500">Signed in as {user.name}</p>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-6 shadow-xl ring-1 ring-gray-100 transition hover:shadow-2xl">
            <div className="text-lg font-semibold text-gray-900">Layered Assessments</div>
            <div className="mt-2 text-sm text-gray-600">Progress through levels from fundamentals to projects.</div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-xl ring-1 ring-gray-100 transition hover:shadow-2xl">
            <div className="text-lg font-semibold text-gray-900">Fail → Learn → Reattempt</div>
            <div className="mt-2 text-sm text-gray-600">Immediate feedback and curated resources for growth.</div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-xl ring-1 ring-gray-100 transition hover:shadow-2xl">
            <div className="text-lg font-semibold text-gray-900">Verified Talent</div>
            <div className="mt-2 text-sm text-gray-600">Companies see job‑ready, verified candidates only.</div>
          </div>
        </div>
      </section>
    </div>
  );
}
