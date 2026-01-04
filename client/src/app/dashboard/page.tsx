'use client';

import { useAuth } from '../../context/AuthContext';
import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api, { getCached } from '../../utils/api';

interface Skill {
  _id: string;
  name: string;
  category: string;
  icon?: string;
  description?: string;
}

export default function Dashboard() {
  const { user, loading, isAuthenticated, refreshUser } = useAuth();
  const router = useRouter();
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [addingSkill, setAddingSkill] = useState<string | null>(null);
  
  // Animation state and ref for Explore Skills
  const exploreSectionRef = useRef<HTMLDivElement>(null);
  const [exploreAnimTrigger, setExploreAnimTrigger] = useState(0);

  const handleExploreClick = () => {
    if (exploreSectionRef.current) {
      exploreSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setExploreAnimTrigger(prev => prev + 1);
    }
  };

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.push('/login');
    }
  }, [loading, isAuthenticated, router]);

  useEffect(() => {
    let active = true;
    const fetchSkills = async () => {
      try {
        const res = await getCached<Skill[]>('/skills');
        if (active) setAvailableSkills(res.data);
      } catch (err) {
        console.error('Error fetching skills', err);
      }
    };
    if (user?.role === 'candidate' && availableSkills.length === 0) {
      fetchSkills();
    }
    return () => { active = false; };
  }, [user?.role, availableSkills.length]);

  const handleAddSkill = useCallback(async (skillId: string) => {
    setAddingSkill(skillId);
    try {
      await api.put('/auth/skills', { skillId });
      await refreshUser(); // Refresh user to get updated skills list
    } catch (err) {
      console.error('Error adding skill', err);
    } finally {
      setAddingSkill(null);
    }
  }, [refreshUser]);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    bio: user?.bio || '',
    github: user?.github || '',
    linkedin: user?.linkedin || '',
  });

  useEffect(() => {
    if (user) {
      setProfileData({
        bio: user.bio || '',
        github: user.github || '',
        linkedin: user.linkedin || '',
      });
    }
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', profileData);
      await refreshUser();
      setIsEditingProfile(false);
    } catch (err) {
      console.error('Error updating profile', err);
    }
  };

  const userSkillIds = useMemo(() => (user?.skills?.map(s => s.skill._id) || []), [user]);
  const skillsToAdd = useMemo(() => availableSkills.filter(s => !userSkillIds.includes(s._id)), [availableSkills, userSkillIds]);
  const skillsCount = useMemo(() => user?.skills?.length || 0, [user]);
  const verifiedCount = useMemo(() => user?.skills?.filter(s => s.status === 'verified').length || 0, [user]);
  const inProgressCount = useMemo(() => user?.skills?.filter(s => s.status === 'verifying').length || 0, [user]);
  const nextSkill = useMemo(() => (user?.skills?.find(s => s.status === 'verifying') || user?.skills?.find(s => s.status === 'interested')) ?? null, [user]);
  const nextSkillLabel = useMemo(() => nextSkill
    ? (nextSkill.status === 'verifying' ? `Resume ${nextSkill.skill.name} · Layer ${nextSkill.currentLayer}` : `Start ${nextSkill.skill.name} · Layer 1`)
    : 'Explore skills', [nextSkill]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 p-8">
      <style>{`
        @keyframes startup-entry {
          0% { opacity: 0; transform: translateY(20px) scale(0.96); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .startup-card-anim {
          animation: startup-entry 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
          opacity: 0; /* Start hidden so animation controls visibility */
        }
      `}</style>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 appear-up">
          <div className="card card-hover p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">Control Center</h1>
                <p className="mt-2 text-gray-600">
                  Your verification journey and growth resources in one place.
                </p>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 capitalize">
                {user.role}
              </span>
            </div>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 appear-up-delayed">
              <div className="rounded-lg bg-white ring-1 ring-gray-100 p-4 hover-elevate metric-card">
                <div className="text-xs font-medium tracking-wide text-gray-500 uppercase">Skills</div>
                <div className="mt-1 text-2xl font-semibold text-gray-900 metric-value">{skillsCount}</div>
              </div>
              <div className="rounded-lg bg-white ring-1 ring-gray-100 p-4 hover-elevate metric-card">
                <div className="text-xs font-medium tracking-wide text-gray-500 uppercase">Verified</div>
                <div className="mt-1 text-2xl font-semibold text-gray-900 metric-value">{verifiedCount}</div>
              </div>
              <div className="rounded-lg bg-white ring-1 ring-gray-100 p-4 hover-elevate metric-card">
                <div className="text-xs font-medium tracking-wide text-gray-500 uppercase">In Progress</div>
                <div className="mt-1 text-2xl font-semibold text-gray-900 metric-value">{inProgressCount}</div>
              </div>
            </div>
            <div className="mt-6">
              <button
                onClick={() => nextSkill ? router.push(`/assessment/${nextSkill.skill._id}`) : handleExploreClick()}
                className="btn-premium bg-indigo-600 text-white px-5 py-2 font-medium hover:bg-indigo-700"
              >
                {nextSkillLabel}
              </button>
            </div>
          </div>
        </div>
        
        {/* Profile Summary */}
        <div className="bg-white overflow-hidden rounded-xl shadow-xl ring-1 ring-gray-100 mb-8 transition hover:shadow-2xl">
          <div className="px-6 py-6 sm:px-8 flex justify-between items-center">
            <div>
              <div className="flex justify-between items-start">
                 <div>
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Welcome, {user.name}
                  </h3>
                  <p className="mt-1 max-w-2xl text-sm text-gray-500">
                    {user.role === 'candidate' ? 'Track your skills and assessments.' : 'Manage your job postings.'}
                  </p>
                 </div>
                 {user.role === 'candidate' && !isEditingProfile && (
                   <button 
                     onClick={() => setIsEditingProfile(true)}
                     className="inline-flex items-center rounded-lg bg-white px-3 py-2 text-indigo-700 font-medium shadow-sm hover:shadow-md border border-indigo-100 transition"
                   >
                     Edit Profile
                   </button>
                 )}
              </div>

              {/* Profile Details View */}
              {!isEditingProfile && user.role === 'candidate' && (
                <div className="mt-4 border-t border-gray-200 pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <span className="block text-xs text-gray-500 font-medium uppercase">Bio</span>
                      <p className="text-sm text-gray-900">{user.bio || 'No bio added.'}</p>
                    </div>
                    <div>
                      <span className="block text-xs text-gray-500 font-medium uppercase">GitHub</span>
                      {user.github ? (
                        <a href={user.github} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:underline">
                          {user.github}
                        </a>
                      ) : (
                        <p className="text-sm text-gray-400">Not connected</p>
                      )}
                    </div>
                    <div>
                      <span className="block text-xs text-gray-500 font-medium uppercase">LinkedIn</span>
                      {user.linkedin ? (
                        <a href={user.linkedin} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:underline">
                          {user.linkedin}
                        </a>
                      ) : (
                        <p className="text-sm text-gray-400">Not connected</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Edit Profile Form */}
              {isEditingProfile && (
                <form onSubmit={handleProfileUpdate} className="mt-4 border-t border-gray-200 pt-4 space-y-4">
                  <div>
                    <label htmlFor="bio" className="block text-sm font-medium text-gray-700">Bio</label>
                    <textarea
                      id="bio"
                      rows={3}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                      value={profileData.bio}
                      onChange={(e) => setProfileData({...profileData, bio: e.target.value})}
                      placeholder="Tell us about yourself..."
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="github" className="block text-sm font-medium text-gray-700">GitHub URL</label>
                      <input
                        type="url"
                        id="github"
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        value={profileData.github}
                        onChange={(e) => setProfileData({...profileData, github: e.target.value})}
                        placeholder="https://github.com/username"
                      />
                    </div>
                    <div>
                      <label htmlFor="linkedin" className="block text-sm font-medium text-gray-700">LinkedIn URL</label>
                      <input
                        type="url"
                        id="linkedin"
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        value={profileData.linkedin}
                        onChange={(e) => setProfileData({...profileData, linkedin: e.target.value})}
                        placeholder="https://linkedin.com/in/username"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end space-x-3">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 focus:outline-none transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-lg shadow-indigo-600/30 text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none transition"
                    >
                      Save Profile
                    </button>
                  </div>
                </form>
              )}
            </div>
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-sm font-medium bg-indigo-100 text-indigo-800 capitalize">
              {user.role}
            </span>
          </div>
        </div>

        {user.role === 'candidate' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* My Skills Section */}
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">My Skills</h2>
              <div className="bg-white rounded-xl shadow-xl ring-1 ring-gray-100 p-6 transition hover:shadow-2xl">
                {user.skills && user.skills.length > 0 ? (
                  <ul className="divide-y divide-gray-100">
                    {user.skills.map((userSkill) => (
                      <li key={userSkill.skill._id} className="py-4 flex items-center justify-between transition hover:bg-gray-50 rounded-lg px-3 hover-elevate">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
                            <span className="font-bold">{userSkill.skill.name[0]}</span>
                          </div>
                          <div className="ml-4 flex-1">
                            <div className="flex justify-between items-center mb-2">
                              <h4 className="text-lg font-medium text-gray-900">{userSkill.skill.name}</h4>
                              <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                userSkill.status === 'verified' ? 'bg-green-100 text-green-800' : 
                                userSkill.status === 'verifying' ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-800'
                              }`}>
                                {userSkill.status === 'verified' ? 'Verified' : 
                                 userSkill.status === 'verifying' ? 'In Progress' : 'Not Started'}
                              </span>
                            </div>
                            
                            {/* Layer Progress Visualization */}
                            <div className="flex items-center space-x-3">
                              {[1, 2, 3].map(layer => {
                                const currentLayer = userSkill.currentLayer || 1;
                                const isCompleted = userSkill.status === 'verified' || (userSkill.status === 'verifying' && layer < currentLayer);
                                const isCurrent = userSkill.status !== 'verified' && layer === currentLayer;
                                const layerScore = userSkill.layerScores?.find(ls => ls.layer === layer)?.score;

                                return (
                                  <div key={layer} className="flex flex-col items-start min-w-[80px]">
                                    <div className="progress-track">
                                      <div className={`${isCompleted ? 'progress-complete' : isCurrent ? 'progress-current' : ''}`}></div>
                                    </div>
                                    <span className="mt-1 text-xs text-gray-500">
                                      L{layer} {layerScore ? `(${layerScore.toFixed(0)}%)` : ''} {userSkill.layerScores?.find(ls => ls.layer === layer)?.passed ? '✓' : ''}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                        <div className="ml-4">
                           {userSkill.status !== 'verified' && (
                             <button 
                               onClick={() => router.push(`/assessment/${userSkill.skill._id}`)}
                               className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-lg shadow-lg shadow-indigo-600/30 text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition"
                             >
                               {userSkill.status === 'interested' ? 'Start Layer 1' : `Continue Layer ${userSkill.currentLayer}`}
                             </button>
                           )}
                           {userSkill.status === 'verified' && (
                             <button disabled className="text-green-600 font-bold text-xl">
                               ✓
                             </button>
                           )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-gray-500">You have not added any skills yet.</p>
                )}
              </div>
            </div>

            {/* Available Skills Section */}
            <div ref={exploreSectionRef}>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Explore Skills</h2>
              <div className={`bg-white rounded-xl shadow-xl ring-1 ring-gray-100 p-6 transition-all duration-500 hover:shadow-2xl ${exploreAnimTrigger > 0 ? 'ring-2 ring-indigo-100 shadow-indigo-100' : ''}`}>
                {skillsToAdd.length > 0 ? (
                   <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                     {skillsToAdd.map((skill, index) => (
                       <li 
                         key={`${skill._id}-${exploreAnimTrigger}`} 
                         className="relative rounded-xl border border-gray-200 bg-white px-6 py-5 shadow-sm flex items-center space-x-3 hover:shadow-md hover:border-indigo-300 hover:-translate-y-1 transition-all duration-300 startup-card-anim focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500"
                         style={{ animationDelay: `${index * 100}ms` }}
                       >
                         <div className="flex-shrink-0">
                           <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 shadow-sm">
                             {skill.name[0]}
                           </div>
                         </div>
                         <div className="flex-1 min-w-0">
                           <span className="absolute inset-0" aria-hidden="true" />
                           <p className="text-sm font-medium text-gray-900">{skill.name}</p>
                           <p className="text-sm text-gray-500 truncate">{skill.category}</p>
                         </div>
                         <button
                            onClick={() => handleAddSkill(skill._id)}
                            disabled={addingSkill === skill._id}
                            className="z-10 inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-lg text-indigo-700 bg-indigo-100 hover:bg-indigo-200 shadow-sm hover:shadow-md transition focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                         >
                           {addingSkill === skill._id ? 'Adding...' : 'Add'}
                         </button>
                       </li>
                     ))}
                   </ul>
                ) : (
                  <p className="text-gray-500">No new skills available to add.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {user.role === 'company' && (
          <div className="mt-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Posted Jobs</h2>
            <div className="bg-white rounded-xl shadow-xl ring-1 ring-gray-100 p-6 transition hover:shadow-2xl">
              <p className="text-gray-500">No jobs posted yet.</p>
              <button className="mt-4 bg-indigo-600 text-white px-4 py-2 rounded-lg shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition">
                Post a Job
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
