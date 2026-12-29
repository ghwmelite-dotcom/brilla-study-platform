import { OnboardingModal, FeatureTour, OnboardingTrigger } from '@/components/guide';
import { CounselorBrieTrigger, CounselorBrieWizard } from '@/components/guidance';

export default function StudentGuides() {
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
