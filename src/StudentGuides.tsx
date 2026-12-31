import { useLocation } from 'react-router-dom';
import { OnboardingModal, FeatureTour, OnboardingTrigger } from '@/components/guide';
import { CounselorBrieTrigger, CounselorBrieWizard } from '@/components/guidance';

export default function StudentGuides() {
  // Keep the public sample independent of learner onboarding, even on a first login.
  const { pathname } = useLocation();
  if (/^\/partners\/?$/i.test(pathname)) return null;

  return (
    <>
      {import.meta.env.VITE_COUNSELOR_BRIE_ENABLED !== 'true' && (
        <>
          <OnboardingTrigger />
          <OnboardingModal />
        </>
      )}
      <CounselorBrieTrigger />
      <CounselorBrieWizard />
      <FeatureTour />
    </>
  );
}
