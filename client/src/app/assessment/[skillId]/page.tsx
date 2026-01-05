'use client';

import { useRouter } from 'next/navigation';

export default function AssessmentPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="bg-gray-800 p-8 rounded-xl border border-gray-700 shadow-2xl">
          <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-600 mb-4">
            Coming Soon
          </h1>
          <p className="text-gray-300 mb-8 text-lg">
            This skill assessment module is currently being rebuilt to provide a better experience.
            Stay tuned!
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-medium transition-all duration-200 transform hover:scale-[1.02] focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
