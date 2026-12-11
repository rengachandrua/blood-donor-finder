import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { toast } from 'react-hot-toast';
import { Heart, User, Droplet, Phone, MapPin, FileText, Calendar, CheckCircle, Clock, XCircle } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';

export default function DonorForm() {
  const { user } = useAuth();
  const [existingDonor, setExistingDonor] = useState(null);
  const [checking, setChecking] = useState(true);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    bloodGroup: user?.bloodGroup || '',
    phone: user?.phone || '',
    address: '',
    city: user?.city || '',
    lastDonatedDate: '',
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await api.get('/donor/me');
        if (res.data) {
          setExistingDonor(res.data);
        }
      } catch {
        // 404 means no donor profile exists yet
      } finally {
        setChecking(false);
      }
    };
    checkStatus();
  }, []);

  const handle = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/donor/add', formData);
      toast.success('Your donor application has been submitted.');
      const res = await api.get('/donor/me');
      setExistingDonor(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit application.');
    } finally {
      setLoading(false);
    }
  };

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const inputClass =
    'w-full px-5 py-3 border-2 border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-2xl focus:outline-none focus:border-blood-500 focus:bg-white dark:focus:bg-slate-800 transition-all font-bold text-slate-700 dark:text-white';

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <div className="w-12 h-12 border-4 border-blood-200 border-t-blood-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold animate-pulse">Checking Donor Status...</p>
      </div>
    );
  }

  if (existingDonor) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white dark:bg-slate-900 rounded-[48px] shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-800">
          <div
            className={`p-10 text-center text-white ${
              existingDonor.status === 'approved'
                ? 'bg-gradient-to-br from-green-600 to-green-400'
                : existingDonor.status === 'rejected'
                ? 'bg-gradient-to-br from-red-600 to-red-400'
                : 'bg-gradient-to-br from-amber-500 to-amber-400'
            }`}
          >
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white/20 backdrop-blur-md rounded-3xl mb-4">
              {existingDonor.status === 'approved' ? (
                <CheckCircle className="w-10 h-10" />
              ) : existingDonor.status === 'rejected' ? (
                <XCircle className="w-10 h-10" />
              ) : (
                <Clock className="w-10 h-10" />
              )}
            </div>
            <h2 className="text-3xl font-black mb-1 italic uppercase tracking-tight">
              {existingDonor.status === 'approved'
                ? 'Verified Blood Donor'
                : existingDonor.status === 'rejected'
                ? 'Application Declined'
                : 'Verification Pending'}
            </h2>
            <p className="text-white/90 font-bold">
              {existingDonor.status === 'approved'
                ? 'Your profile is active in the donor search.'
                : existingDonor.status === 'rejected'
                ? 'Please contact an admin for more details.'
                : 'An admin is reviewing your application.'}
            </p>
          </div>

          <div className="p-10 space-y-8">
            <div className="grid grid-cols-2 gap-6 text-center">
              <div className="bg-slate-50 dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Blood Group</p>
                <p className="text-3xl font-black text-blood-600">{existingDonor.bloodGroup}</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">City</p>
                <p className="text-xl font-black text-slate-700 dark:text-white">{existingDonor.city}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50/50 dark:bg-slate-800 rounded-2xl">
                <span className="text-slate-500 font-bold text-sm">Full Name</span>
                <span className="text-slate-800 dark:text-white font-black">{existingDonor.name}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50/50 dark:bg-slate-800 rounded-2xl">
                <span className="text-slate-500 font-bold text-sm">Contact Number</span>
                <span className="text-slate-800 dark:text-white font-black">{existingDonor.phone}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50/50 dark:bg-slate-800 rounded-2xl">
                <span className="text-slate-500 font-bold text-sm">Registration Date</span>
                <span className="text-slate-800 dark:text-white font-black">
                  {new Date(existingDonor.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/dashboard')}
              className="w-full h-16 bg-slate-900 dark:bg-blood-600 text-white rounded-[24px] font-black hover:bg-slate-800 dark:hover:bg-blood-700 transition shadow-xl"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10">
      <div className="bg-gradient-to-br from-blood-800 to-blood-600 p-12 rounded-[48px] text-white shadow-2xl mb-10 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl animate-pulse"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white shadow-xl rounded-3xl mb-6 scale-110 rotate-3 transition-transform hover:rotate-0">
            <Heart className="w-10 h-10 text-blood-600 fill-blood-600" />
          </div>
          <h1 className="text-4xl font-black mb-3 italic">Donor Registration</h1>
          <p className="text-blood-100 font-bold opacity-90 max-w-md mx-auto">
            Fill out your donor details. Once approved by an admin, your profile will be visible in donor search.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-12 rounded-[48px] shadow-sm border border-slate-100 dark:border-slate-800">
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                <span className="flex items-center gap-2"><User className="w-4 h-4" /> Full Name</span>
              </label>
              <input
                required
                type="text"
                placeholder="Enter your full name"
                className={inputClass}
                value={formData.name}
                onChange={handle('name')}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                <span className="flex items-center gap-2"><Droplet className="w-4 h-4 text-blood-500" /> Blood Group</span>
              </label>
              <select
                required
                className={inputClass}
                value={formData.bloodGroup}
                onChange={handle('bloodGroup')}
              >
                <option value="">Select Group</option>
                {bloodGroups.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                <span className="flex items-center gap-2"><Phone className="w-4 h-4" /> Phone Number</span>
              </label>
              <input
                required
                type="tel"
                placeholder="Enter your mobile number"
                className={inputClass}
                value={formData.phone}
                onChange={handle('phone')}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                <span className="flex items-center gap-2"><MapPin className="w-4 h-4" /> City</span>
              </label>
              <input
                required
                type="text"
                placeholder="Enter your city"
                className={inputClass}
                value={formData.city}
                onChange={handle('city')}
              />
            </div>

            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                <span className="flex items-center gap-2"><Calendar className="w-4 h-4" /> Last Donation Date (Optional)</span>
              </label>
              <input
                type="date"
                className={inputClass}
                value={formData.lastDonatedDate}
                onChange={handle('lastDonatedDate')}
                max={new Date().toISOString().slice(0, 10)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
              <span className="flex items-center gap-2"><FileText className="w-4 h-4" /> Residential Address</span>
            </label>
            <textarea
              required
              rows={3}
              placeholder="Enter your residential address"
              className={`${inputClass} resize-none`}
              value={formData.address}
              onChange={handle('address')}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-20 bg-slate-900 dark:bg-blood-600 hover:bg-blood-600 dark:hover:bg-blood-700 text-white rounded-[32px] font-black transition-all flex items-center justify-center gap-3 disabled:opacity-60 shadow-xl hover:-translate-y-1 active:scale-95"
          >
            <Heart className="w-6 h-6 fill-current" />
            {loading ? 'Submitting Application...' : 'Register as a Donor'}
          </button>
        </form>
      </div>
    </div>
  );
}
