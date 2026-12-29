import { useState, useEffect, useId, useLayoutEffect, useRef } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  GraduationCap,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  School,
  BadgeCheck,
  Calendar,
  Briefcase,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle2,
  Users,
  Phone,
  Crown,
  Globe,
  Ticket,
  Copy,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { EMAIL_VERIFICATION_REWARD_XP } from '@/lib/rewardConstants';
import { cn } from '@/utils';
import { PlanSelectionStep } from './PlanSelectionStep';
import { Turnstile } from '@/components/common/Turnstile';
import { useTurnstile } from '@/hooks/useTurnstile';
import { ExamTypeSelector } from './ExamTypeSelector';
import { GoogleSignInButton } from './GoogleSignInButton';

import {track} from '@/growth/Visit';
type AuthMode = 'login' | 'register';
type UserRole = 'student' | 'teacher' | 'parent';
type SchoolLevel = 'jss' | 'shs' | 'international';
type RegistrationStatus = 'idle' | 'pending' | 'approved' | 'error';
type RegistrationStep = 'role' | 'schoolLevel' | 'plan' | 'form';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

interface FormErrors {
  [key: string]: string;
}

export function AuthModal({ isOpen, onClose, initialMode = 'login' }: AuthModalProps) {
  const { register, login, isLoading, clearError } = useAuthStore();
  const turnstile = useTurnstile();

  const [mode, setMode] = useState<AuthMode | 'forgot'>(initialMode);
  useEffect(()=>{if(isOpen && mode==='register')void track('signup_open')},[mode,isOpen]);
  const resetChallenge = turnstile.reset;

  // Sync mode with initialMode when modal opens and reset form when closed
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      // Delay reset to avoid UI flicker during close animation
      const timer = setTimeout(() => {
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setName('');
        setSchoolLevel('');
        setYearGroup('');
        setSchoolName('');
        setHouse('');
        setTeacherLicenseNumber('');
        setSubjectsTaught([]);
        setYearsExperience('');
        setQualifications('');
        setPhoneNumber('');
        setParentInviteCode('');
        setSelectedExamTypes([]);
        setPrimaryExamType('');
        setFormErrors({});
        setSelectedRole(null);
        setSelectedTierId(null);
        setRegistrationStep('role');
        setRegistrationStatus('idle');
        setRegistrationMessage('');
        setShowPassword(false);
        setReferralCode('');
        setReferralValidation('idle');
        setReferralSchoolName(null);
        setGeneratedReferralCode(null);
        resetChallenge();
        clearError();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, clearError, resetChallenge]);

  // Prefill the referral code from the ?ref= URL param — affiliate links
  // (/api/affiliates/ref/:code) land users on /register?ref=CODE, which
  // redirects here preserving the param.
  useEffect(() => {
    if (!isOpen) return;
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) {
      const code = ref.trim().toUpperCase();
      setReferralCode(code);
      validateReferralCode(code);
    }
  }, [isOpen]);

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [registrationStep, setRegistrationStep] = useState<RegistrationStep>('role');
  const [showPassword, setShowPassword] = useState(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus>('idle');
  const [registrationMessage, setRegistrationMessage] = useState('');

  // Common fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');

  // Student-specific fields
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel | ''>('');
  const [yearGroup, setYearGroup] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [house, setHouse] = useState('');

  // Teacher-specific fields
  const [teacherLicenseNumber, setTeacherLicenseNumber] = useState('');
  const [subjectsTaught, setSubjectsTaught] = useState<string[]>([]);
  const [yearsExperience, setYearsExperience] = useState('');
  const [qualifications, setQualifications] = useState('');


  // Parent-specific fields
  const [phoneNumber, setPhoneNumber] = useState('');
  const [parentInviteCode, setParentInviteCode] = useState('');

  // Exam type preferences (for students and teachers)
  const [selectedExamTypes, setSelectedExamTypes] = useState<string[]>([]);
  const [primaryExamType, setPrimaryExamType] = useState('');

  // Optional attribution code and the new student's generated share code
  const [referralCode, setReferralCode] = useState('');
  const [referralValidation, setReferralValidation] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [referralSchoolName, setReferralSchoolName] = useState<string | null>(null);
  const [generatedReferralCode, setGeneratedReferralCode] = useState<string | null>(null);

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setName('');
    setSchoolLevel('');
    setYearGroup('');
    setSchoolName('');
    setHouse('');
    setTeacherLicenseNumber('');
    setSubjectsTaught([]);
    setYearsExperience('');
    setQualifications('');
    setPhoneNumber('');
    setParentInviteCode('');
    setSelectedExamTypes([]);
    setPrimaryExamType('');
    setFormErrors({});
    setSelectedRole(null);
    setSelectedTierId(null);
    setRegistrationStep('role');
    setRegistrationStatus('idle');
    setRegistrationMessage('');
    setReferralCode('');
    setReferralValidation('idle');
    setReferralSchoolName(null);
    setGeneratedReferralCode(null);
    clearError();
  };

  // Handle role selection - students go to school level, teachers to plan, parents to form
  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    if (role === 'student') {
      setRegistrationStep('schoolLevel');
    } else if (role === 'teacher') {
      setRegistrationStep('plan');
    } else {
      // Parents skip plan selection
      setRegistrationStep('form');
    }
  };

  // Handle school level selection for students
  const handleSchoolLevelSelect = (level: SchoolLevel) => {
    setSchoolLevel(level);
    setRegistrationStep('plan');
  };

  // Handle going back in the registration flow
  const handleRegistrationBack = () => {
    resetChallenge();
    if (registrationStep === 'form') {
      if (selectedRole === 'student' || selectedRole === 'teacher') {
        setRegistrationStep('plan');
      } else {
        setSelectedRole(null);
        setRegistrationStep('role');
      }
    } else if (registrationStep === 'plan') {
      if (selectedRole === 'student') {
        // Students go back to school level selection
        setSelectedTierId(null);
        setRegistrationStep('schoolLevel');
      } else {
        // Teachers go back to role selection
        setSelectedRole(null);
        setSelectedTierId(null);
        setRegistrationStep('role');
      }
    } else if (registrationStep === 'schoolLevel') {
      setSelectedRole(null);
      setSchoolLevel('');
      setRegistrationStep('role');
    }
  };

  const handleModeSwitch = (newMode: AuthMode) => {
    resetForm();
    turnstile.reset();
    setMode(newMode);
  };

  const handleGoogleError = (error: string) => {
    setFormErrors({ submit: error });
    resetChallenge();
  };

  // Live-check a referral/invite code against the public validate endpoint.
  // Empty input skips the call and clears the state.
  const validateReferralCode = async (code: string) => {
    const clearReferralError = (prev: FormErrors): FormErrors => {
      if (!prev.referralCode) return prev;
      const next = { ...prev };
      delete next.referralCode;
      return next;
    };
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setReferralValidation('idle');
      setReferralSchoolName(null);
      setFormErrors(clearReferralError);
      return;
    }
    setReferralValidation('checking');
    setReferralSchoolName(null);
    const response = await api.get<{ valid: boolean; schoolName: string | null }>(
      `/affiliates/validate-code/${encodeURIComponent(trimmed)}`
    );
    if (response.success && response.data?.valid) {
      setReferralValidation('valid');
      setReferralSchoolName(response.data.schoolName);
      setFormErrors(clearReferralError);
    } else {
      setReferralValidation('invalid');
      setFormErrors(prev => ({
        ...prev,
        referralCode: response.success ? 'This code is not valid' : (response.error || 'Could not verify the code'),
      }));
    }
  };


  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    // Common validation
    if (!email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }

    if (mode === 'register') {
      if (!name.trim()) {
        errors.name = 'Full name is required';
      }

      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }

      if (!selectedRole) {
        errors.role = 'Please select a role';
        setFormErrors(errors);
        return false;
      }

      // Role-specific validation
      if (selectedRole === 'student') {
        if (!schoolLevel) {
          errors.schoolLevel = 'Please select your school level';
        }
        if (!yearGroup) {
          errors.yearGroup = 'Please select your year/form';
        }
        if (!schoolName.trim()) {
          errors.schoolName = 'School name is required';
        }
      }

      if (selectedRole === 'teacher') {
        if (!teacherLicenseNumber.trim()) {
          errors.teacherLicenseNumber = 'GES License number is required';
        }
        if (!schoolName.trim()) {
          errors.schoolName = 'School name is required';
        }
        if (subjectsTaught.length === 0) {
          errors.subjectsTaught = 'Please select at least one subject';
        }
        if (!yearsExperience) {
          errors.yearsExperience = 'Years of experience is required';
        }
      }


      if (selectedRole === 'parent') {
        if (!phoneNumber.trim()) {
          errors.phoneNumber = 'Phone number is required';
        } else if (!/^(\+233|0)\d{9}$/.test(phoneNumber.replace(/\s/g, ''))) {
          errors.phoneNumber = 'Please enter a valid Ghanaian phone number';
        }
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      focusInvalid.current = true;
      return;
    }

    // Verify Turnstile is completed
    if (!turnstile.isVerified || !turnstile.token) {
      setFormErrors({ submit: 'Please complete the security check.' });
      return;
    }

    setIsSubmitting(true);
    clearError();

    try {
      if (mode === 'login') {
        // Store login authenticates against the API (surfaces account status errors)
        await login(email, password, turnstile.token);
        onClose();
      } else {
        // Students are signed in immediately; teacher and parent roles remain pending.
        void track('signup_submit');
        const result = await register({
          email,
          password,
          name,
          role: selectedRole!,
          schoolLevel: selectedRole === 'student' ? (schoolLevel as 'jss' | 'shs') : undefined,
          yearGroup: selectedRole === 'student' ? parseInt(yearGroup) : undefined,
          schoolName: schoolName || undefined,
          house: selectedRole === 'student' ? house || undefined : undefined,
          teacherLicenseNumber: selectedRole === 'teacher' ? teacherLicenseNumber : undefined,
          subjectsTaught: selectedRole === 'teacher' ? subjectsTaught : undefined,
          yearsExperience: selectedRole === 'teacher' ? yearsExperience : undefined,
          qualifications: selectedRole === 'teacher' ? qualifications : undefined,
          phoneNumber: selectedRole === 'parent' ? phoneNumber : undefined,
          inviteCode: selectedRole === 'parent' && parentInviteCode ? parentInviteCode : undefined,
          selectedTierId: selectedTierId || undefined,
          turnstileToken: turnstile.token,
          // Include exam type preferences for students and teachers
          examTypeIds: (selectedRole === 'student' || selectedRole === 'teacher') && selectedExamTypes.length > 0
            ? selectedExamTypes
            : undefined,
          primaryExamTypeId: (selectedRole === 'student' || selectedRole === 'teacher') && primaryExamType
            ? primaryExamType
            : undefined,
          // Optional attribution code (trimmed, uppercased)
          referralCode: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined,
        });

        if (result.status === 'approved') {
          setRegistrationStatus('approved');
          setGeneratedReferralCode(result.referralCode || null);
        } else {
          setRegistrationStatus('pending');
        }
        setRegistrationMessage(result.message);
      }
    } catch (err) {
      if (mode === 'register') {
        setRegistrationStatus('error');
      }
      setFormErrors({ submit: err instanceof Error ? err.message : 'An error occurred. Please try again.' });
      // Reset turnstile on error so user can try again
      turnstile.reset();
    } finally {
      setIsSubmitting(false);
    }
  };

  const subjects = [
    'Mathematics', 'English Language', 'Integrated Science', 'Social Studies',
    'Physics', 'Chemistry', 'Biology', 'Economics', 'Geography', 'History',
    'French', 'ICT', 'Elective Mathematics', 'Government',
  ];

  const toggleSubject = (subject: string) => {
    setSubjectsTaught(prev =>
      prev.includes(subject)
        ? prev.filter(s => s !== subject)
        : [...prev, subject]
    );
  };

  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const focusInvalid = useRef(false);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) return;
    element.showModal();
    return () => element.close();
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || mode === 'forgot') return;
    heading.current?.focus();
    if (content.current) content.current.scrollTop = 0;
  }, [isOpen, mode, registrationStep, registrationStatus]);

  useLayoutEffect(() => {
    if (!focusInvalid.current) return;
    focusInvalid.current = false;
    dialog.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [formErrors]);

  const field = (key: string, required = true) => ({
    id: id + key,
    'aria-required': required || undefined,
    'aria-invalid': formErrors[key] ? true : undefined,
    'aria-describedby': formErrors[key] ? id + key + '-error' : undefined,
  });

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id + 'title'}
      onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent p-4 open:flex items-center justify-center backdrop:bg-transparent [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-neutral-900 [&_button:focus-visible]:ring-offset-2"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="relative px-6 py-5 bg-gradient-to-r from-primary via-primary to-accent text-white">
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-2 right-1 p-3.5 text-white hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {mode === 'register' && registrationStep !== 'role' && (
            <button
              onClick={handleRegistrationBack}
              aria-label="Previous registration step"
              className="absolute top-2 left-1 p-3.5 text-white hover:bg-white/20 rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="text-center px-8">
            <h2 ref={heading} tabIndex={-1} id={id + 'title'} className="text-xl font-bold">
              {mode === 'forgot' ? 'Reset your password' : mode === 'login'
                ? 'Welcome Back!'
                : registrationStep === 'role'
                  ? 'Create Account'
                  : registrationStep === 'schoolLevel' ? 'Choose Your School Level'
                  : registrationStep === 'plan'
                    ? 'Choose Your Plan'
                    : `Register as ${selectedRole?.charAt(0).toUpperCase()}${selectedRole?.slice(1)}`
              }
            </h2>
            <p className="text-white/80 text-sm mt-1">
              {mode === 'forgot' ? 'Use the email you signed up with.' : mode === 'login'
                ? 'Sign in to continue your learning journey'
                : registrationStep === 'role'
                  ? 'Choose how you want to join Brilla'
                  : registrationStep === 'plan'
                    ? 'Select a plan that works for you'
                    : 'Complete your registration'
              }
            </p>
          </div>
        </div>

        {/* Content */}
        <div ref={content} className="flex-1 overflow-y-auto p-4 sm:p-6">
          {mode === 'forgot' ? (
            <ForgotPasswordForm email={email} setEmail={setEmail} onBack={() => setMode('login')} />
          ) : registrationStatus === 'approved' ? (
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900">Welcome to BrillaPrep!</h3>
              <p className="text-neutral-600 mt-3 max-w-sm mx-auto">
                {registrationMessage}
              </p>

              {generatedReferralCode && (
                <div className="mt-6 p-4 bg-primary/5 border border-primary/20 rounded-xl text-left">
                  <p className="text-sm font-medium text-neutral-900">Your share code</p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 px-3 py-2 bg-white border border-neutral-200 rounded-lg text-center font-bold tracking-wider text-primary">
                      {generatedReferralCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(generatedReferralCode)}
                      aria-label="Copy your share code"
                      className="p-2.5 border border-neutral-200 rounded-lg text-neutral-600 hover:bg-white transition-colors"
                    >
                      <Copy className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-xs text-neutral-600 mt-2">
                    Share this code with friends. They can enter it during registration.
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
                  <BadgeCheck className="h-5 w-5 text-amber-700" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-amber-950">
                    Confirm your email and earn {EMAIL_VERIFICATION_REWARD_XP} XP
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    Open the verification email we sent. Your reward is added immediately after confirmation.
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="mt-6 px-6 py-2.5 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-colors"
              >
                Start learning
              </button>
            </div>
          ) : registrationStatus === 'pending' ? (
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-10 h-10 text-amber-600" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900">Registration Submitted!</h3>
              <p className="text-neutral-600 mt-3 max-w-sm mx-auto">
                {registrationMessage}
              </p>

              <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-100">
                <h4 className="font-medium text-blue-900 mb-2">What happens next?</h4>
                <ul className="text-sm text-blue-700 space-y-2 text-left">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>An administrator will review your application</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>You'll receive a notification once approved</span>
                  </li>
                  {selectedTierId && selectedTierId !== 'tier_free' ? (
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>Your 14-day free trial starts automatically upon approval</span>
                    </li>
                  ) : (
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>Then you can log in and start learning!</span>
                    </li>
                  )}
                </ul>
              </div>

              <button
                onClick={onClose}
                className="mt-6 px-6 py-2.5 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-colors"
              >
                Got it, thanks!
              </button>
            </div>
          ) : mode === 'register' && registrationStep === 'role' ? (
            // Role Selection
            <div className="space-y-4">
              <p className="text-center text-neutral-600 mb-4">I am a...</p>

              <button
                onClick={() => handleRoleSelect('student')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-primary hover:bg-primary/5 transition-all group"
              >
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                  <GraduationCap className="w-6 h-6 text-blue-600" />
                </div>
                <div className="text-left flex-1">
                  <h3 className="font-semibold text-neutral-900">Student</h3>
                  <p className="text-sm text-neutral-500">JSS or SHS student preparing for exams</p>
                </div>
                <div className="text-xs text-primary font-medium flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  Premium available
                </div>
              </button>

              <button
                onClick={() => handleRoleSelect('teacher')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-primary hover:bg-primary/5 transition-all group"
              >
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:bg-green-200 transition-colors">
                  <BookOpen className="w-6 h-6 text-green-600" />
                </div>
                <div className="text-left flex-1">
                  <h3 className="font-semibold text-neutral-900">Teacher</h3>
                  <p className="text-sm text-neutral-500">Educator with GES registration</p>
                </div>
                <div className="text-xs text-primary font-medium flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  Premium available
                </div>
              </button>


              <button
                onClick={() => handleRoleSelect('parent')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-primary hover:bg-primary/5 transition-all group"
              >
                <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center group-hover:bg-amber-200 transition-colors">
                  <Users className="w-6 h-6 text-amber-600" />
                </div>
                <div className="text-left">
                  <h3 className="font-semibold text-neutral-900">Parent/Guardian</h3>
                  <p className="text-sm text-neutral-500">Monitor your ward's learning progress</p>
                </div>
              </button>

              <div className="pt-4 text-center">
                <p className="text-neutral-600 text-sm">
                  Already have an account?{' '}
                  <button
                    onClick={() => handleModeSwitch('login')}
                    className="text-primary font-medium hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </div>
          ) : mode === 'register' && registrationStep === 'schoolLevel' && selectedRole === 'student' ? (
            // School Level Selection for Students
            <div className="space-y-4">
              <button
                onClick={handleRegistrationBack}
                className="flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <div className="text-center mb-4">
                <h3 className="text-lg font-semibold text-neutral-900">What's your school level?</h3>
                <p className="text-sm text-neutral-500 mt-1">This helps us show you the right content</p>
              </div>

              <button
                onClick={() => handleSchoolLevelSelect('jss')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all group"
              >
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                  <School className="w-6 h-6 text-blue-600" />
                </div>
                <div className="text-left flex-1">
                  <h3 className="font-semibold text-neutral-900">Junior High School (JHS)</h3>
                  <p className="text-sm text-neutral-500">JHS 1, JHS 2, or JHS 3 student</p>
                </div>
              </button>

              <button
                onClick={() => handleSchoolLevelSelect('shs')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-green-500 hover:bg-green-50 transition-all group"
              >
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:bg-green-200 transition-colors">
                  <GraduationCap className="w-6 h-6 text-green-600" />
                </div>
                <div className="text-left flex-1">
                  <h3 className="font-semibold text-neutral-900">Senior High School (SHS)</h3>
                  <p className="text-sm text-neutral-500">SHS 1, SHS 2, or SHS 3 student</p>
                </div>
              </button>

              <button
                onClick={() => handleSchoolLevelSelect('international')}
                className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-xl hover:border-purple-500 hover:bg-purple-50 transition-all group"
              >
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center group-hover:bg-purple-200 transition-colors">
                  <Globe className="w-6 h-6 text-purple-600" />
                </div>
                <div className="text-left flex-1">
                  <h3 className="font-semibold text-neutral-900">International School</h3>
                  <p className="text-sm text-neutral-500">Cambridge IGCSE or A-Level student</p>
                </div>
              </button>

              <div className="pt-4 text-center">
                <p className="text-neutral-600 text-sm">
                  Already have an account?{' '}
                  <button
                    onClick={() => handleModeSwitch('login')}
                    className="text-primary font-medium hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </div>
          ) : mode === 'register' && registrationStep === 'plan' && selectedRole && (selectedRole === 'student' || selectedRole === 'teacher') ? (
            // Plan Selection Step
            <PlanSelectionStep
              role={selectedRole}
              selectedTierId={selectedTierId}
              onSelectTier={setSelectedTierId}
              onBack={handleRegistrationBack}
              onContinue={() => setRegistrationStep('form')}
            />
          ) : (
            // Login or Registration Form
            <form onSubmit={handleSubmit} className="space-y-4">
              {formErrors.submit && (
                <div role="alert" className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  <AlertCircle aria-hidden="true" className="w-4 h-4 flex-shrink-0" />
                  {formErrors.submit}
                </div>
              )}

              {/* Google Sign-In/Sign-Up Button */}
              {mode === 'login' && (
                <>
                  <GoogleSignInButton
                    mode="login"
                    onError={handleGoogleError}
                    disabled={isSubmitting || isLoading || !turnstile.isVerified}
                    turnstileToken={turnstile.token}
                  />
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-neutral-200" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-3 bg-white text-neutral-500">or continue with email</span>
                    </div>
                  </div>
                </>
              )}

              {/* Google Sign-Up moved to just above the submit button so every
                  choice made on this form is captured into the OAuth data. */}

              {mode === 'register' && (
                <div>
                  <label htmlFor={id + 'name'} className="block text-sm font-medium text-neutral-700 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                    <input
                      type="text"
                      {...field('name')}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className={cn(
                        'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                        formErrors.name ? 'border-red-300' : 'border-neutral-300'
                      )}
                    />
                  </div>
                  {formErrors.name && <p id={id + 'name-error'} className="text-red-700 text-xs mt-1">{formErrors.name}</p>}
                </div>
              )}

              <div>
                <label htmlFor={id + 'email'} className="block text-sm font-medium text-neutral-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                  <input
                    type="email"
                    {...field('email')}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={cn(
                      'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                      formErrors.email ? 'border-red-300' : 'border-neutral-300'
                    )}
                  />
                </div>
                {formErrors.email && <p id={id + 'email-error'} className="text-red-700 text-xs mt-1">{formErrors.email}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1 text-sm font-medium">
                  <label htmlFor={id + 'password'} className="text-neutral-700">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      disabled={isSubmitting || isLoading}
                      className="min-h-11 text-primary hover:underline focus-visible:underline"
                      onClick={() => {
                        setPassword('');
                        setShowPassword(false);
                        setFormErrors({});
                        clearError();
                        resetChallenge();
                        setMode('forgot');
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...field('password')}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={cn(
                      'w-full pl-10 pr-12 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                      formErrors.password ? 'border-red-300' : 'border-neutral-300'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-3.5 text-neutral-600 hover:text-neutral-900"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {formErrors.password && <p id={id + 'password-error'} className="text-red-700 text-xs mt-1">{formErrors.password}</p>}
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor={id + 'confirmPassword'} className="block text-sm font-medium text-neutral-700 mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        {...field('confirmPassword')}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm your password"
                        className={cn(
                          'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                          formErrors.confirmPassword ? 'border-red-300' : 'border-neutral-300'
                        )}
                      />
                    </div>
                    {formErrors.confirmPassword && <p id={id + 'confirmPassword-error'} className="text-red-700 text-xs mt-1">{formErrors.confirmPassword}</p>}
                  </div>

                  {/* Optional referral attribution */}
                  <div>
                    <label htmlFor={id + 'referralCode'} className="block text-sm font-medium text-neutral-700 mb-1">
                      Referral code (optional)
                    </label>
                    <div className="relative">
                      <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                      <input
                        type="text"
                        {...field('referralCode', false)}
                        value={referralCode}
                        onChange={(e) => {
                          setReferralCode(e.target.value.toUpperCase());
                          setReferralValidation('idle');
                          setReferralSchoolName(null);
                        }}
                        onBlur={() => validateReferralCode(referralCode)}
                        placeholder="Enter a friend's share code"
                        className={cn(
                          'w-full pl-10 pr-12 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 uppercase',
                          formErrors.referralCode
                            ? 'border-red-300'
                            : referralValidation === 'valid'
                              ? 'border-green-400'
                              : 'border-neutral-300'
                        )}
                      />
                      {referralValidation === 'checking' && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 animate-spin" />
                      )}
                      {referralValidation === 'valid' && (
                        <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />
                      )}
                    </div>
                    {formErrors.referralCode && <p id={id + 'referralCode-error'} className="text-red-700 text-xs mt-1">{formErrors.referralCode}</p>}
                    {referralValidation === 'valid' && (
                      <p className="text-green-600 text-xs mt-1">
                        Code verified{referralSchoolName ? ` — ${referralSchoolName}` : ''}
                      </p>
                    )}
                    <p className="text-neutral-500 text-xs mt-1">
                      Have one? Enter it here. You will receive your own share code after registration.
                    </p>
                  </div>

                  {/* Student-specific fields */}
                  {selectedRole === 'student' && (
                    <>
                      <fieldset>
                        <legend className="block text-sm font-medium text-neutral-700 mb-1">
                          School Level
                        </legend>
                        <div className="grid sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            aria-pressed={schoolLevel === 'jss'}
                            onClick={() => { setSchoolLevel('jss'); setYearGroup(''); }}
                            className={cn(
                              'p-3 border-2 rounded-lg text-center transition-all',
                              schoolLevel === 'jss'
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-neutral-200 hover:border-neutral-300'
                            )}
                          >
                            <span className="font-medium text-sm">JHS</span>
                            <span className="block text-xs text-neutral-500">Junior High</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={schoolLevel === 'shs'}
                            onClick={() => { setSchoolLevel('shs'); setYearGroup(''); }}
                            className={cn(
                              'p-3 border-2 rounded-lg text-center transition-all',
                              schoolLevel === 'shs'
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-neutral-200 hover:border-neutral-300'
                            )}
                          >
                            <span className="font-medium text-sm">SHS</span>
                            <span className="block text-xs text-neutral-500">Senior High</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={schoolLevel === 'international'}
                            onClick={() => { setSchoolLevel('international'); setYearGroup(''); }}
                            className={cn(
                              'p-3 border-2 rounded-lg text-center transition-all',
                              schoolLevel === 'international'
                                ? 'border-purple-500 bg-purple-50 text-purple-700'
                                : 'border-neutral-200 hover:border-neutral-300'
                            )}
                          >
                            <span className="font-medium text-sm">Int'l</span>
                            <span className="block text-xs text-neutral-500">IGCSE/A-Level</span>
                          </button>
                        </div>
                        {formErrors.schoolLevel && <p id={id + 'schoolLevel-error'} className="text-red-700 text-xs mt-1">{formErrors.schoolLevel}</p>}
                      </fieldset>

                      {schoolLevel && (
                        <div>
                          <label htmlFor={id + 'yearGroup'} className="block text-sm font-medium text-neutral-700 mb-1">
                            {schoolLevel === 'jss' ? 'Form' : 'Year'}
                          </label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <select
                              {...field('yearGroup')}
                              value={yearGroup}
                              onChange={(e) => setYearGroup(e.target.value)}
                              className={cn(
                                'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 appearance-none bg-white',
                                formErrors.yearGroup ? 'border-red-300' : 'border-neutral-300'
                              )}
                            >
                              <option value="">Select {schoolLevel === 'jss' ? 'Form' : 'Year'}</option>
                              {schoolLevel === 'jss' ? (
                                <>
                                  <option value="1">Form 1 (JHS 1)</option>
                                  <option value="2">Form 2 (JHS 2)</option>
                                  <option value="3">Form 3 (JHS 3)</option>
                                </>
                              ) : schoolLevel === 'shs' ? (
                                <>
                                  <option value="1">Year 1 (SHS 1)</option>
                                  <option value="2">Year 2 (SHS 2)</option>
                                  <option value="3">Year 3 (SHS 3)</option>
                                </>
                              ) : (
                                <>
                                  <option value="10">Year 10 (IGCSE)</option>
                                  <option value="11">Year 11 (IGCSE)</option>
                                  <option value="12">Year 12 (A-Level AS)</option>
                                  <option value="13">Year 13 (A-Level A2)</option>
                                </>
                              )}
                            </select>
                          </div>
                          {formErrors.yearGroup && <p id={id + 'yearGroup-error'} className="text-red-700 text-xs mt-1">{formErrors.yearGroup}</p>}
                        </div>
                      )}

                      {/* Exam Type Selection */}
                      {schoolLevel && (
                        <ExamTypeSelector
                          schoolLevel={schoolLevel === 'jss' ? 'jhs' : schoolLevel === 'shs' ? 'shs' : 'international'}
                          selectedExamTypes={selectedExamTypes}
                          primaryExamType={primaryExamType}
                          onChange={(examTypeIds, primaryId) => {
                            setSelectedExamTypes(examTypeIds);
                            setPrimaryExamType(primaryId);
                          }}
                          error={formErrors.examTypes}
                        />
                      )}

                      <div>
                        <label htmlFor={id + 'schoolName'} className="block text-sm font-medium text-neutral-700 mb-1">
                          School Name
                        </label>
                        <div className="relative">
                          <School className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <input
                            type="text"
                            {...field('schoolName')}
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder="e.g., Achimota School"
                            className={cn(
                              'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                              formErrors.schoolName ? 'border-red-300' : 'border-neutral-300'
                            )}
                          />
                        </div>
                        {formErrors.schoolName && <p id={id + 'schoolName-error'} className="text-red-700 text-xs mt-1">{formErrors.schoolName}</p>}
                      </div>

                      <div>
                        <label htmlFor={id + 'house'} className="block text-sm font-medium text-neutral-700 mb-1">
                          House (Optional)
                        </label>
                        <select
                          {...field('house', false)}
                          value={house}
                          onChange={(e) => setHouse(e.target.value)}
                          className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 appearance-none bg-white"
                        >
                          <option value="">Select House</option>
                          <option value="Blue House">Blue House</option>
                          <option value="Red House">Red House</option>
                          <option value="Green House">Green House</option>
                          <option value="Yellow House">Yellow House</option>
                        </select>
                      </div>
                    </>
                  )}

                  {/* Teacher-specific fields */}
                  {selectedRole === 'teacher' && (
                    <>
                      <div>
                        <label htmlFor={id + 'teacherLicenseNumber'} className="block text-sm font-medium text-neutral-700 mb-1">
                          GES License Number
                        </label>
                        <div className="relative">
                          <BadgeCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <input
                            type="text"
                            {...field('teacherLicenseNumber')}
                            value={teacherLicenseNumber}
                            onChange={(e) => setTeacherLicenseNumber(e.target.value)}
                            placeholder="e.g., GES/2020/12345"
                            className={cn(
                              'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                              formErrors.teacherLicenseNumber ? 'border-red-300' : 'border-neutral-300'
                            )}
                          />
                        </div>
                        {formErrors.teacherLicenseNumber && <p id={id + 'teacherLicenseNumber-error'} className="text-red-700 text-xs mt-1">{formErrors.teacherLicenseNumber}</p>}
                        <p className="text-xs text-neutral-500 mt-1">Your Ghana Education Service registration number</p>
                      </div>

                      <div>
                        <label htmlFor={id + 'schoolName'} className="block text-sm font-medium text-neutral-700 mb-1">
                          School Name
                        </label>
                        <div className="relative">
                          <School className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <input
                            type="text"
                            {...field('schoolName')}
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder="e.g., Achimota School"
                            className={cn(
                              'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                              formErrors.schoolName ? 'border-red-300' : 'border-neutral-300'
                            )}
                          />
                        </div>
                        {formErrors.schoolName && <p id={id + 'schoolName-error'} className="text-red-700 text-xs mt-1">{formErrors.schoolName}</p>}
                      </div>

                      <fieldset aria-describedby={formErrors.subjectsTaught ? id + 'subjectsTaught-error' : undefined}>
                        <legend className="block text-sm font-medium text-neutral-700 mb-1">
                          Subjects Taught
                        </legend>
                        <div className="flex flex-wrap gap-2 p-3 border border-neutral-300 rounded-lg max-h-32 overflow-y-auto">
                          {subjects.map((subject) => (
                            <button
                              key={subject}
                              type="button"
                              aria-pressed={subjectsTaught.includes(subject)}
                              aria-invalid={formErrors.subjectsTaught ? true : undefined}
                              onClick={() => toggleSubject(subject)}
                              className={cn(
                                'px-2.5 py-1 text-xs rounded-full border transition-all',
                                subjectsTaught.includes(subject)
                                  ? 'bg-primary text-white border-primary'
                                  : 'bg-white text-neutral-600 border-neutral-300 hover:border-primary'
                              )}
                            >
                              {subject}
                            </button>
                          ))}
                        </div>
                        {formErrors.subjectsTaught && <p id={id + 'subjectsTaught-error'} className="text-red-700 text-xs mt-1">{formErrors.subjectsTaught}</p>}
                      </fieldset>

                      <div>
                        <label htmlFor={id + 'yearsExperience'} className="block text-sm font-medium text-neutral-700 mb-1">
                          Years of Teaching Experience
                        </label>
                        <div className="relative">
                          <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <select
                            {...field('yearsExperience')}
                            value={yearsExperience}
                            onChange={(e) => setYearsExperience(e.target.value)}
                            className={cn(
                              'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 appearance-none bg-white',
                              formErrors.yearsExperience ? 'border-red-300' : 'border-neutral-300'
                            )}
                          >
                            <option value="">Select experience</option>
                            <option value="0-2">0-2 years</option>
                            <option value="3-5">3-5 years</option>
                            <option value="6-10">6-10 years</option>
                            <option value="11-20">11-20 years</option>
                            <option value="20+">20+ years</option>
                          </select>
                        </div>
                        {formErrors.yearsExperience && <p id={id + 'yearsExperience-error'} className="text-red-700 text-xs mt-1">{formErrors.yearsExperience}</p>}
                      </div>

                      <div>
                        <label htmlFor={id + 'qualifications'} className="block text-sm font-medium text-neutral-700 mb-1">
                          Qualifications (Optional)
                        </label>
                        <div className="relative">
                          <FileText className="absolute left-3 top-3 w-5 h-5 text-neutral-400" />
                          <textarea
                            {...field('qualifications', false)}
                            value={qualifications}
                            onChange={(e) => setQualifications(e.target.value)}
                            placeholder="e.g., B.Ed Mathematics, M.A Education"
                            rows={2}
                            className="w-full pl-10 pr-4 py-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 resize-none"
                          />
                        </div>
                      </div>

                      {/* Exam Types Taught */}
                      <ExamTypeSelector
                        schoolLevel="shs"
                        selectedExamTypes={selectedExamTypes}
                        primaryExamType={primaryExamType}
                        onChange={(examTypeIds, primaryId) => {
                          setSelectedExamTypes(examTypeIds);
                          setPrimaryExamType(primaryId);
                        }}
                        isTeacher={true}
                        error={formErrors.examTypes}
                      />
                    </>
                  )}

                  {/* Parent-specific fields */}
                  {selectedRole === 'parent' && (
                    <>
                      <div>
                        <label htmlFor={id + 'phoneNumber'} className="block text-sm font-medium text-neutral-700 mb-1">
                          Phone Number
                        </label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <input
                            type="tel"
                            {...field('phoneNumber')}
                            autoComplete="tel"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="e.g., 0244123456 or +233244123456"
                            className={cn(
                              'w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900',
                              formErrors.phoneNumber ? 'border-red-300' : 'border-neutral-300'
                            )}
                          />
                        </div>
                        {formErrors.phoneNumber && <p id={id + 'phoneNumber-error'} className="text-red-700 text-xs mt-1">{formErrors.phoneNumber}</p>}
                        <p className="text-xs text-neutral-500 mt-1">We'll use this for important notifications about your ward</p>
                      </div>

                      <div>
                        <label htmlFor={id + 'parentInviteCode'} className="block text-sm font-medium text-neutral-700 mb-1">
                          Student Invite Code (Optional)
                        </label>
                        <div className="relative">
                          <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                          <input
                            type="text"
                            {...field('parentInviteCode', false)}
                            value={parentInviteCode}
                            onChange={(e) => setParentInviteCode(e.target.value.toUpperCase())}
                            placeholder="e.g., ABC123"
                            maxLength={6}
                            className="w-full pl-10 pr-4 py-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 uppercase"
                          />
                        </div>
                        <p className="text-xs text-neutral-500 mt-1">
                          If your child gave you an invite code, enter it here. You can also add it later from settings.
                        </p>
                      </div>

                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-sm text-amber-800">
                          <strong>How it works:</strong> Your child generates an invite code from their account.
                          Once linked, you can view their learning progress, achievements, and study activity.
                        </p>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Turnstile Security Check */}
              <div className="flex justify-center">
                <Turnstile
                  key={turnstile.widgetKey}
                  onVerify={turnstile.handleVerify}
                  onError={turnstile.handleError}
                  onExpire={turnstile.handleExpire}
                  theme="light"
                  size="normal"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isLoading || !turnstile.isVerified}
                className="w-full py-3 bg-gradient-to-r from-primary to-accent text-white font-medium rounded-lg hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting || isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                  </>
                ) : (
                  mode === 'login' ? 'Sign In' : 'Create Account'
                )}
              </button>

              {/* Google Sign-Up (register mode only). Placed AFTER the form
                  fields so everything the user has chosen — plan, year group,
                  exam types, referral code, teacher credentials — is captured
                  into the OAuth registration data. OAuth initiation also uses
                  the completed Turnstile challenge. */}
              {mode === 'register' && selectedRole && (
                <>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-neutral-200" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-3 bg-white text-neutral-500">or</span>
                    </div>
                  </div>
                  <GoogleSignInButton
                    mode="register"
                    role={selectedRole}
                    registrationData={{
                      ...(selectedRole === 'student' && schoolLevel ? { schoolLevel } : {}),
                      ...(selectedRole === 'student' && yearGroup ? { yearGroup: parseInt(yearGroup) } : {}),
                      ...(schoolName.trim() ? { schoolName: schoolName.trim() } : {}),
                      ...(selectedRole === 'student' && house ? { house } : {}),
                      ...(selectedRole === 'teacher' && teacherLicenseNumber.trim() ? { teacherLicenseNumber: teacherLicenseNumber.trim() } : {}),
                      ...(selectedRole === 'teacher' && subjectsTaught.length > 0 ? { subjectsTaught } : {}),
                      ...(selectedRole === 'teacher' && yearsExperience ? { yearsExperience } : {}),
                      ...(selectedRole === 'teacher' && qualifications.trim() ? { qualifications: qualifications.trim() } : {}),
                      ...(selectedTierId ? { selectedTierId } : {}),
                      ...(selectedExamTypes.length > 0 ? { examTypeIds: selectedExamTypes } : {}),
                      ...(primaryExamType ? { primaryExamTypeId: primaryExamType } : {}),
                      ...(referralCode.trim() ? { referralCode: referralCode.trim().toUpperCase() } : {}),
                    }}
                    onError={handleGoogleError}
                    disabled={isSubmitting || isLoading || !turnstile.isVerified}
                    turnstileToken={turnstile.token}
                  />
                </>
              )}

              <div className="text-center pt-2">
                <p className="text-neutral-600 text-sm">
                  {mode === 'login' ? (
                    <>
                      Don't have an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('register')}
                        className="text-primary font-medium hover:underline"
                      >
                        Sign Up
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('login')}
                        className="text-primary font-medium hover:underline"
                      >
                        Sign In
                      </button>
                    </>
                  )}
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}

function ForgotPasswordForm({ email, setEmail, onBack }: {
  email: string;
  setEmail: (email: string) => void;
  onBack: () => void;
}) {
  const challenge = useTurnstile();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const requestLink = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || !challenge.token) return;
    setSending(true);
    setError('');
    try {
      const result = await api.forgotPassword(email.trim(), challenge.token);
      if (result.success) {
        setSent(true);
      } else {
        setError(result.error || 'Could not request a reset link. Please try again.');
        challenge.reset();
      }
    } catch {
      setError('Could not request a reset link. Check your connection and try again.');
      challenge.reset();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {sent ? (
        <div role="status" className="space-y-2 text-neutral-700">
          <h3 className="font-semibold text-neutral-900">Check your inbox</h3>
          <p className="text-sm break-words">
            If there’s a BrillaPrep account for {email}, we’ll send a reset link.
            It expires in one hour. Check your spam folder too.
          </p>
        </div>
      ) : (
        <form onSubmit={requestLink} className="space-y-4">
          <label className="block text-sm font-medium text-neutral-700">
            Email address
            <input
              type="email" required autoFocus autoComplete="email" value={email}
              disabled={sending} onChange={event => setEmail(event.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5 focus:ring-2 focus:ring-primary"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-center">
            <Turnstile key={challenge.widgetKey} onVerify={challenge.handleVerify}
              onError={challenge.handleError} onExpire={challenge.handleExpire} theme="light" />
          </div>
          <button type="submit" disabled={sending || !challenge.isVerified}
            className="w-full rounded-lg bg-primary py-3 font-medium text-white disabled:opacity-50">
            {sending ? 'Requesting link…' : 'Send reset link'}
          </button>
        </form>
      )}
      <button type="button" disabled={sending} onClick={onBack}
        className="mx-auto flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to sign in
      </button>
    </div>
  );
}
