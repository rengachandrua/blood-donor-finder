import { useState, useEffect } from 'react';
import api from '../utils/api';
import { toast } from 'react-hot-toast';
import {
  CheckCircle, XCircle, Users, Heart, AlertCircle,
  BarChart3, List, Clock, Droplet, Key
} from 'lucide-react';

export default function AdminDashboard() {
  const [donors, setDonors] = useState([]);
  const [users, setUsers] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalDonors: 0, totalRequests: 0 });
  const [activeTab, setActiveTab] = useState('overview');
  const [filter, setFilter] = useState('pending');

  const fetchStats = async () => {
    try {
      const res = await api.get('/donor/stats');
      setStats(res.data);
    } catch {
      toast.error('Failed to load statistics.');
    }
  };

  const fetchDonors = async () => {
    try {
      const res = await api.get('/donor/all');
      setDonors(res.data);
    } catch {
      toast.error('Failed to load donor applications.');
    }
  };

  useEffect(() => {
    let active = true;
    const loadAdminData = async () => {
      try {
        const [statsRes, donorsRes, usersRes, historyRes, feedbackRes] = await Promise.all([
          api.get('/donor/stats'),
          api.get('/donor/all'),
          api.get('/user/all'),
          api.get('/request/all'),
          api.get('/feedback/all'),
        ]);
        if (active) {
          setStats(statsRes.data);
          setDonors(donorsRes.data);
          setUsers(usersRes.data);
          setHistory(historyRes.data);
          setFeedback(feedbackRes.data);
        }
      } catch {
        if (active) toast.error('Failed to load admin dashboard data.');
      }
    };
    loadAdminData();
    return () => {
      active = false;
    };
  }, []);

  const handleResetPassword = async (userId, userName) => {
    const newPassword = window.prompt(`Enter new password for ${userName} (min. 6 characters):`);
    if (!newPassword) return;

    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }

    try {
      await api.put(`/user/reset-password/${userId}`, { newPassword });
      toast.success(`Password updated for ${userName}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password reset failed.');
    }
  };

  const handleDonorStatus = async (id, action) => {
    try {
      await api.put(`/donor/${action}/${id}`);
      toast.success(`Donor ${action === 'approve' ? 'approved' : 'rejected'} successfully.`);
      fetchDonors();
      fetchStats();
    } catch {
      toast.error('Operation failed.');
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'donors', label: 'Donor Apps', icon: Heart },
    { id: 'users', label: 'All Users', icon: Users },
    { id: 'history', label: 'Request Log', icon: List },
    { id: 'feedback', label: 'Feedback', icon: AlertCircle },
  ];

  const pendingDonors = donors.filter((d) => d.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-10">
      {/* Admin Header */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-blood-900 p-10 rounded-3xl text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <BarChart3 size={120} />
        </div>
        <h2 className="text-4xl font-black mb-2">Admin Control Center</h2>
        <p className="text-slate-400 font-medium max-w-xl">
          Monitor platform metrics, manage donor approvals, and oversee donation requests.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white/50 dark:bg-slate-900/80 backdrop-blur-md p-2 rounded-3xl border border-white/50 dark:border-slate-800 shadow-sm overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-max flex items-center justify-center gap-2 py-4 px-6 rounded-2xl font-bold transition text-sm ${
                activeTab === tab.id
                  ? 'bg-slate-900 dark:bg-blood-600 text-white shadow-xl'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { label: 'Total Users', value: stats.totalUsers || 0, icon: Users, color: 'text-blue-600', bg: 'bg-blue-100' },
              { label: 'Approved Donors', value: stats.totalDonors || 0, icon: Heart, color: 'text-green-600', bg: 'bg-green-100' },
              { label: 'Donation Requests', value: stats.totalRequests || history.length, icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-100' },
            ].map((stat, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 p-8 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 group hover:border-slate-300 transition-all">
                <div className={`w-14 h-14 rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <stat.icon className="w-8 h-8" />
                </div>
                <h4 className="text-3xl font-black text-slate-800 dark:text-white">{stat.value}</h4>
                <p className="text-slate-500 font-bold text-sm uppercase tracking-wider">{stat.label}</p>
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-6">
              Pending Donor Applications ({pendingDonors})
            </h3>
            <div className="space-y-3">
              {donors
                .filter((d) => d.status === 'pending')
                .map((donor) => (
                  <div
                    key={donor._id}
                    className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl flex justify-between items-center border border-slate-100 dark:border-slate-700"
                  >
                    <div>
                      <p className="font-bold text-slate-800 dark:text-white">
                        {donor.name}{' '}
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 ml-2">
                          {donor.city}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 font-medium">
                        Blood Group: <span className="text-blood-600 font-bold">{donor.bloodGroup}</span> · Applied on{' '}
                        {new Date(donor.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDonorStatus(donor._id, 'approve')}
                        className="p-2 bg-green-100 text-green-700 rounded-xl hover:bg-green-200 transition"
                      >
                        <CheckCircle className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDonorStatus(donor._id, 'reject')}
                        className="p-2 bg-red-100 text-red-700 rounded-xl hover:bg-red-200 transition"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              {pendingDonors === 0 && (
                <p className="text-slate-400 text-center py-4">No pending donor applications.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Donors Tab */}
      {activeTab === 'donors' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
            <h3 className="text-xl font-black text-slate-800 dark:text-white">Donor Approvals</h3>
            <div className="flex gap-2">
              {['pending', 'approved', 'rejected'].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilter(s)}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                    filter === s
                      ? 'bg-slate-900 dark:bg-blood-600 text-white shadow-lg'
                      : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Name</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Blood Group</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">City</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Status</th>
                  {filter === 'pending' && (
                    <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800 font-medium">
                {donors
                  .filter((d) => d.status === filter)
                  .map((donor) => (
                    <tr key={donor._id}>
                      <td className="px-8 py-6">
                        <p className="font-bold text-slate-800 dark:text-white">{donor.name}</p>
                        <p className="text-xs text-slate-400">{donor.phone}</p>
                      </td>
                      <td className="px-8 py-6">
                        <span className="bg-blood-100 text-blood-700 px-3 py-1 rounded-lg font-black">
                          {donor.bloodGroup}
                        </span>
                      </td>
                      <td className="px-8 py-6 text-slate-600 dark:text-slate-300">{donor.city}</td>
                      <td className="px-8 py-6">
                        <span
                          className={`px-3 py-1 rounded-lg text-[10px] font-black ${
                            donor.status === 'approved'
                              ? 'bg-green-100 text-green-700'
                              : donor.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-yellow-100 text-yellow-700'
                          }`}
                        >
                          {donor.status.toUpperCase()}
                        </span>
                      </td>
                      {filter === 'pending' && (
                        <td className="px-8 py-6">
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleDonorStatus(donor._id, 'approve')}
                              className="p-2 bg-green-500 text-white rounded-xl hover:bg-green-600 shadow-md shadow-green-100 dark:shadow-none transition"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDonorStatus(donor._id, 'reject')}
                              className="p-2 bg-red-500 text-white rounded-xl hover:bg-red-600 shadow-md shadow-red-100 dark:shadow-none transition"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <h3 className="text-xl font-black text-slate-800 dark:text-white">All Registered Users</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">User Details</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Role</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Blood</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">City</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Joined Date</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800 font-medium text-slate-600 dark:text-slate-300">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-8 py-6">
                      <p className="font-bold text-slate-800 dark:text-white">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-8 py-6">
                      <span className="px-3 py-1 rounded-lg text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-8 py-6">
                      <span className="font-black text-blood-600">{u.bloodGroup}</span>
                    </td>
                    <td className="px-8 py-6">{u.city}</td>
                    <td className="px-8 py-6 text-xs text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-8 py-6">
                      <button
                        onClick={() => handleResetPassword(u._id, u.name)}
                        className="mx-auto flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-900 hover:text-white rounded-xl font-bold transition text-xs"
                        title="Reset User Password"
                      >
                        <Key size={14} />
                        <span>Reset Pass</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Tab */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <h3 className="text-xl font-black text-slate-800 dark:text-white">Donation Request Log</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Interaction</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Blood</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Current Status</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800 font-medium">
                {history.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-800 dark:text-white font-bold">{item.userId?.name || 'User'}</span>
                        <span className="text-slate-400 text-xs text-nowrap">requested to</span>
                        <span className="text-blood-700 font-bold">{item.recipientId?.name || 'Donor'}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6 font-black text-blood-600">{item.bloodGroup}</td>
                    <td className="px-8 py-6">
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold text-xs ${
                          item.status === 'Approved'
                            ? 'text-green-600'
                            : item.status === 'Rejected'
                            ? 'text-red-500'
                            : 'text-yellow-600'
                        }`}
                      >
                        {item.status === 'Approved' ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : item.status === 'Rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {item.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-xs text-slate-400 font-medium">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Feedback Tab */}
      {activeTab === 'feedback' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <h3 className="text-xl font-black text-slate-800 dark:text-white">User Feedback & Ratings</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">User</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Rating</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Message</th>
                  <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800 font-medium text-slate-600 dark:text-slate-300">
                {feedback.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-8 py-6 font-bold text-slate-800 dark:text-white">{f.name}</td>
                    <td className="px-8 py-6">
                      <div className="flex gap-0.5 text-yellow-500 font-black">
                        {[...Array(f.rating)].map((_, i) => (
                          <Droplet key={i} className="w-3 h-3 fill-current" />
                        ))}
                      </div>
                    </td>
                    <td className="px-8 py-6 italic text-slate-500">&ldquo;{f.message}&rdquo;</td>
                    <td className="px-8 py-6 text-xs text-slate-400">
                      {new Date(f.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
                {feedback.length === 0 && (
                  <tr>
                    <td colSpan="4" className="text-center py-10 opacity-40">
                      No feedback submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
