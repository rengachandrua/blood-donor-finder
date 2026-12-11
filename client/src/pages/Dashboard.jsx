import { useState, useEffect } from 'react';
import api from '../utils/api';
import { toast } from 'react-hot-toast';
import {
  User, Clock, CheckCircle, ArrowDownLeft, ArrowUpRight,
  Search, MapPin, Droplet, UserPlus, MessageSquare, Phone
} from 'lucide-react';
import { useAuth } from '../utils/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchParams, setSearchParams] = useState({ bloodGroup: 'All', city: '' });
  const [searching, setSearching] = useState(false);
  const [activeTab, setActiveTab] = useState('search');
  const [feedback, setFeedback] = useState({ message: '', rating: 5 });

  const fetchMyRequests = async () => {
    try {
      const res = await api.get('/request/my');
      setRequests(res.data);
    } catch {
      toast.error('Failed to load your sent requests.');
    }
  };

  const fetchIncomingRequests = async () => {
    try {
      const res = await api.get('/request/incoming');
      setIncomingRequests(res.data);
    } catch {
      toast.error('Failed to load incoming requests.');
    }
  };

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [myRes, incRes] = await Promise.all([
          api.get('/request/my'),
          api.get('/request/incoming'),
        ]);
        if (active) {
          setRequests(myRes.data);
          setIncomingRequests(incRes.data);
        }
      } catch {
        if (active) toast.error('Failed to load requests.');
      }
    };
    loadInitial();

    return () => {
      active = false;
    };
  }, []);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await api.get('/donor/search', { params: searchParams });
      setSearchResults(res.data);
      if (res.data.length === 0) {
        toast('No verified donors found for this criteria.');
      }
    } catch {
      toast.error('Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleP2PRequest = async (donorUserId, donorName, bloodGroup) => {
    if (!donorUserId) {
      toast.error('Donor account reference is missing.');
      return;
    }
    try {
      await api.post('/request/create', {
        bloodGroup,
        requestType: 'Receive',
        urgency: 'high',
        quantity: 1,
        recipientId: donorUserId,
      });
      toast.success(`Request sent to ${donorName}!`);
      fetchMyRequests();
      setActiveTab('requests');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send request.');
    }
  };

  const handleResponse = async (id, status) => {
    try {
      await api.put(`/request/p2p-status/${id}`, { status });
      toast.success(`Request ${status === 'Approved' ? 'Accepted' : 'Declined'}`);
      fetchIncomingRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post('/feedback/submit', { ...feedback, name: user?.name });
      toast.success('Thank you for your feedback!');
      setFeedback({ message: '', rating: 5 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit feedback.');
    }
  };

  const tabs = [
    { id: 'search', label: 'Find Donors', icon: Search },
    { id: 'requests', label: 'My Requests', icon: ArrowUpRight },
    { id: 'incoming', label: 'Incoming', icon: ArrowDownLeft, count: incomingRequests.filter((r) => r.status === 'Pending').length },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      {/* Header */}
      <div className="bg-gradient-to-r from-blood-800 to-blood-600 p-10 rounded-[40px] text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <Droplet size={120} />
        </div>
        <div className="relative z-10">
          <h2 className="text-4xl font-black mb-2">Welcome, {user?.name}!</h2>
          <p className="text-blood-100 font-bold opacity-80 max-w-md">
            Connect with verified donors and manage your blood donation requests.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white/70 dark:bg-slate-900/80 backdrop-blur-xl p-2 rounded-3xl border border-white/50 dark:border-slate-800 shadow-xl max-w-4xl mx-auto sticky top-4 z-40 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-max flex items-center justify-center gap-2 py-4 px-6 rounded-2xl font-black transition-all duration-300 ${
                activeTab === tab.id
                  ? 'bg-blood-600 text-white shadow-lg shadow-blood-200 dark:shadow-none scale-105'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className="bg-white text-blood-600 px-2 py-0.5 rounded-full text-[10px]">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SEARCH TAB */}
      {activeTab === 'search' && (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-900 rounded-[32px] p-10 shadow-sm border border-slate-100 dark:border-slate-800">
            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2 flex items-center gap-3">
              <div className="p-2 bg-blood-50 dark:bg-blood-800/20 rounded-xl">
                <Search size={24} className="text-blood-600" />
              </div>
              Search Verified Donors
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-8">
              Note: Eligibility badges reflect a preliminary 3-month donation interval check based on user-reported dates, not medical clearance.
            </p>
            <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Blood Group</label>
                <select
                  className="w-full h-14 px-5 rounded-2xl border-2 border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:border-blood-500 transition-all font-bold text-slate-700 dark:text-white appearance-none cursor-pointer"
                  value={searchParams.bloodGroup}
                  onChange={(e) => setSearchParams({ ...searchParams, bloodGroup: e.target.value })}
                >
                  {['All', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg === 'All' ? 'All Groups' : bg}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">City</label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter your city"
                    className="w-full h-14 pl-12 pr-5 rounded-2xl border-2 border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:border-blood-500 transition-all font-bold text-slate-700 dark:text-white"
                    value={searchParams.city}
                    onChange={(e) => setSearchParams({ ...searchParams, city: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={searching}
                  className="w-full h-14 bg-blood-600 hover:bg-blood-700 text-white rounded-2xl font-black shadow-xl shadow-blood-100 dark:shadow-none transition-all active:scale-95 disabled:opacity-50"
                >
                  {searching ? 'Searching...' : 'Search Donors'}
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {searchResults.map((donor) => {
              const isSelf = String(donor.userId) === String(user?.id);
              return (
                <div
                  key={donor._id}
                  className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 hover:border-blood-200 transition-all group relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blood-50 dark:bg-blood-800/10 rounded-full -mr-16 -mt-16 opacity-50 group-hover:scale-150 transition-transform duration-700"></div>
                  <div className="relative z-10">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-16 h-16 bg-blood-600 text-white rounded-2xl flex items-center justify-center font-black text-2xl shadow-lg shadow-blood-100 dark:shadow-none transition-transform group-hover:rotate-6">
                        {donor.bloodGroup}
                      </div>
                      <div
                        className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 ${
                          donor.isEligible
                            ? 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'
                        }`}
                      >
                        <CheckCircle size={12} /> {donor.isEligible ? 'Eligible' : 'Recent Donation'}
                      </div>
                    </div>
                    <h4 className="text-2xl font-black text-slate-800 dark:text-white mb-1">{donor.name}</h4>
                    <p className="text-slate-500 dark:text-slate-400 font-bold flex items-center gap-2 mb-8 uppercase text-[10px] tracking-widest opacity-80">
                      <MapPin size={14} className="text-blood-500" /> {donor.city}
                    </p>
                    <button
                      disabled={isSelf}
                      onClick={() => handleP2PRequest(donor.userId, donor.name, donor.bloodGroup)}
                      className="w-full h-14 bg-slate-900 dark:bg-blood-600 text-white rounded-2xl font-extrabold flex items-center justify-center gap-3 hover:bg-blood-600 dark:hover:bg-blood-700 transition-all shadow-xl shadow-slate-100 dark:shadow-none disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <UserPlus size={20} /> {isSelf ? 'Your Profile' : 'Request Blood'}
                    </button>
                  </div>
                </div>
              );
            })}
            {hasSearched && !searching && searchResults.length === 0 && (
              <div className="col-span-full bg-white dark:bg-slate-900 rounded-[32px] p-12 text-center border border-slate-100 dark:border-slate-800 text-slate-400 font-bold">
                No verified donors matched your search.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MY REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-900 rounded-[32px] p-10 shadow-sm border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                <div className="p-2 bg-blood-50 dark:bg-blood-800/20 rounded-xl">
                  <ArrowUpRight size={24} className="text-blood-600" />
                </div>
                Sent Requests & Status
              </h3>
              <button
                onClick={fetchMyRequests}
                className="flex items-center gap-2 px-6 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-blood-50 group text-slate-600 dark:text-slate-300 hover:text-blood-600 rounded-2xl font-black transition-all text-xs"
              >
                <Clock size={16} className="group-hover:rotate-180 transition-transform duration-500" /> Refresh List
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {requests.map((req) => (
                <div
                  key={req._id}
                  className={`p-8 rounded-[48px] border-2 transition-all relative ${
                    req.status === 'Approved'
                      ? 'border-green-400 bg-green-50/5'
                      : 'border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm'
                  }`}
                >
                  <div className="flex justify-between items-start mb-8">
                    <div
                      className={`px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        req.status === 'Approved'
                          ? 'bg-green-500 text-white shadow-lg shadow-green-200'
                          : req.status === 'Rejected'
                          ? 'bg-red-500 text-white'
                          : 'bg-yellow-400 text-white'
                      }`}
                    >
                      {req.status === 'Approved' ? 'Accepted' : req.status}
                    </div>
                    <span className="w-12 h-12 flex items-center justify-center bg-blood-50 dark:bg-blood-800/20 text-blood-600 rounded-2xl font-black text-xl">
                      {req.bloodGroup}
                    </span>
                  </div>

                  <div className="mb-8">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 opacity-60">Donor Name</p>
                    <h4 className="text-3xl font-black text-slate-800 dark:text-white">
                      {req.recipientId?.name || 'Donor'}
                    </h4>
                    {req.status === 'Approved' && (
                      <p className="text-green-600 font-bold text-sm mt-1 flex items-center gap-1.5">
                        <CheckCircle size={14} /> Request Accepted by Donor
                      </p>
                    )}
                  </div>

                  {req.status === 'Approved' && req.recipientId ? (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-[32px] shadow-2xl shadow-slate-200/50 dark:shadow-none space-y-5 border border-slate-100 dark:border-slate-700">
                      <div className="space-y-4">
                        <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl">
                          <Phone className="text-blood-600" size={20} />
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contact Number</p>
                            <span className="text-lg font-black text-slate-800 dark:text-white">
                              {req.recipientId.phone || 'N/A'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl">
                          <MessageSquare className="text-blood-600" size={20} />
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Email Address</p>
                            <span className="text-sm font-black text-slate-800 dark:text-white">
                              {req.recipientId.email || 'N/A'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl">
                          <MapPin className="text-blood-600" size={20} />
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">City</p>
                            <span className="text-lg font-black text-slate-800 dark:text-white">
                              {req.recipientId.city || 'Not specified'}
                            </span>
                          </div>
                        </div>
                      </div>
                      {req.recipientId.phone && (
                        <a
                          href={`tel:${req.recipientId.phone}`}
                          className="w-full py-4 bg-slate-900 dark:bg-blood-600 text-white rounded-2xl font-black text-sm shadow-xl hover:bg-blood-600 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          <Phone size={18} /> CALL DONOR
                        </a>
                      )}
                    </div>
                  ) : req.status === 'Pending' ? (
                    <div className="py-10 flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-800/50 rounded-[32px] border-2 border-dashed border-slate-100 dark:border-slate-700">
                      <Clock size={32} className="text-slate-300 mb-2 animate-pulse" />
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Awaiting Donor Reply — Contact Hidden
                      </p>
                    </div>
                  ) : (
                    <div className="p-6 bg-red-50 dark:bg-red-900/20 rounded-3xl border border-red-100 dark:border-red-900/40 text-red-700 dark:text-red-400 font-bold text-sm text-center">
                      Donor is currently unable to assist.
                    </div>
                  )}

                  <p className="text-[10px] text-slate-400 font-bold mt-8 italic text-right">
                    Requested on {new Date(req.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
              {requests.length === 0 && (
                <div className="col-span-full py-20 text-center text-slate-400 font-bold">No sent requests to show.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INCOMING REQUESTS TAB */}
      {activeTab === 'incoming' && (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-900 rounded-[32px] p-10 shadow-sm border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                <div className="p-2 bg-blood-50 dark:bg-blood-800/20 rounded-xl">
                  <ArrowDownLeft size={24} className="text-blood-600" />
                </div>
                Requests For You
              </h3>
              <button
                onClick={fetchIncomingRequests}
                className="flex items-center gap-2 px-6 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-blood-50 group text-slate-600 dark:text-slate-300 hover:text-blood-600 rounded-2xl font-black transition-all text-xs"
              >
                <Clock size={16} className="group-hover:rotate-180 transition-transform duration-500" /> Refresh List
              </button>
            </div>

            <div className="space-y-6">
              {incomingRequests.map((req) => (
                <div
                  key={req._id}
                  className="p-8 rounded-[40px] bg-slate-50 dark:bg-slate-800 border border-white dark:border-slate-700 shadow-sm flex flex-col md:flex-row justify-between items-center gap-8 group hover:bg-white dark:hover:bg-slate-800/90 hover:shadow-xl transition-all duration-500"
                >
                  <div className="flex items-center gap-8 text-center md:text-left">
                    <div className="w-20 h-20 bg-white dark:bg-slate-900 rounded-3xl flex flex-col items-center justify-center shadow-inner border border-slate-100 dark:border-slate-700 group-hover:bg-blood-600 group-hover:text-white transition-colors duration-500">
                      <span className="text-2xl font-black">{req.bloodGroup}</span>
                      <span className="text-[8px] font-black uppercase opacity-60">Needed</span>
                    </div>
                    <div>
                      <h4 className="text-2xl font-black text-slate-800 dark:text-white">{req.userId?.name}</h4>
                      <p className="text-blood-600 font-black uppercase text-[10px] tracking-widest mt-1">
                        City: {req.userId?.city || 'Not specified'}
                      </p>
                      {req.status === 'Approved' && req.userId?.phone && (
                        <p className="text-xs text-green-600 font-bold mt-1">
                          Contact: {req.userId.phone} ({req.userId.email})
                        </p>
                      )}
                      <p className="text-[10px] text-slate-400 font-bold mt-2">
                        Received: {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {req.status === 'Pending' ? (
                    <div className="flex gap-4 w-full md:w-auto">
                      <button
                        onClick={() => handleResponse(req._id, 'Approved')}
                        className="flex-1 md:flex-none h-16 px-10 bg-green-500 text-white rounded-2xl font-black shadow-lg shadow-green-100 dark:shadow-none hover:scale-105 transition active:scale-95"
                      >
                        ACCEPT
                      </button>
                      <button
                        onClick={() => handleResponse(req._id, 'Rejected')}
                        className="flex-1 md:flex-none h-16 px-10 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 rounded-2xl font-black hover:bg-red-500 hover:text-white transition-all active:scale-95"
                      >
                        DECLINE
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`px-10 py-4 rounded-2xl font-black text-sm tracking-widest uppercase ${
                        req.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      Request {req.status === 'Approved' ? 'Accepted' : 'Declined'}
                    </div>
                  )}
                </div>
              ))}
              {incomingRequests.length === 0 && (
                <div className="py-20 text-center text-slate-400 font-bold">No incoming requests at the moment.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK TAB */}
      {activeTab === 'feedback' && (
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="bg-white dark:bg-slate-900 rounded-[40px] p-12 shadow-sm border border-slate-100 dark:border-slate-800 text-center">
            <h3 className="text-3xl font-black text-slate-800 dark:text-white mb-10">Rate Your Experience</h3>
            <form onSubmit={submitFeedback} className="space-y-8 text-left">
              <div className="flex justify-center gap-4 mb-10">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedback({ ...feedback, rating: star })}
                    className={`text-4xl transition-all ${feedback.rating >= star ? 'text-blood-600' : 'text-slate-200 dark:text-slate-700'}`}
                    aria-label={`Rate ${star} out of 5`}
                  >
                    <Droplet size={40} className={feedback.rating >= star ? 'fill-current' : ''} />
                  </button>
                ))}
              </div>
              <textarea
                required
                placeholder="Share your feedback about the platform..."
                className="w-full h-32 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-4 focus:ring-blood-500/10 font-bold text-slate-700 dark:text-white resize-none"
                value={feedback.message}
                onChange={(e) => setFeedback({ ...feedback, message: e.target.value })}
              />
              <button
                type="submit"
                className="w-full h-16 bg-slate-900 dark:bg-blood-600 text-white rounded-2xl font-black text-lg hover:bg-blood-600 dark:hover:bg-blood-700 transition-all"
              >
                Submit Feedback
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <div className="max-w-4xl mx-auto">
          <div className="bg-white dark:bg-slate-900 p-12 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-4">
              <div className="w-32 h-32 bg-slate-100 dark:bg-slate-800 rounded-[48px] flex items-center justify-center text-5xl font-black text-slate-400">
                {user?.name?.charAt(0)}
              </div>
              <h3 className="text-4xl font-black text-slate-800 dark:text-white">{user?.name}</h3>
              <p className="text-blood-600 font-extrabold uppercase tracking-widest">{user?.bloodGroup} Type</p>
            </div>
            <div className="space-y-6">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Email Address</p>
                <p className="text-xl font-black text-slate-800 dark:text-white">{user?.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">City</p>
                <p className="text-xl font-black text-slate-800 dark:text-white">{user?.city}</p>
              </div>
              <div className="pt-6 border-t border-slate-50 dark:border-slate-800">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Account ID</p>
                <p className="text-[10px] font-bold text-slate-400 font-mono">{user?.id || user?._id}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
