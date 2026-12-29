// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Question } from "@/types";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const questions: Question[] = [
  {
    id: "agric-1",
    topicId: "soil-science",
    subjectId: "wassce-agricultural-science",
    questionText: "Which soil layer contains the most humus?",
    questionType: "multiple_choice",
    roundType: "standard",
    options: [
      { id: "A", text: "Topsoil" },
      { id: "B", text: "Bedrock" },
    ],
    correctAnswer: "",
    difficulty: "easy",
    points: 1,
    marks: 1,
    timeLimit: 0,
    createdAt: "2026-08-25T00:00:00.000Z",
  },
  {
    id: "agric-2",
    topicId: "crop-production",
    subjectId: "wassce-agricultural-science",
    questionText: "Which practice reduces soil erosion?",
    questionType: "multiple_choice",
    roundType: "standard",
    options: [
      { id: "A", text: "Contour ploughing" },
      { id: "B", text: "Bush burning" },
    ],
    correctAnswer: "",
    difficulty: "easy",
    points: 1,
    marks: 1,
    timeLimit: 0,
    createdAt: "2026-08-25T00:00:00.000Z",
  },
];

const mocks = vi.hoisted(() => ({
  student:"student-a",
  apiGet: vi.fn(),
  fetchQuestions: false,
  apiPost: vi.fn(),
  navigate: vi.fn(),
  fetchDailyUsage: vi.fn(),
  setUsageFromResponse: vi.fn(),
  checkLimitReached: vi.fn(() => false),
  searchParams:
    "mode=drill&subject=wassce-agricultural-science&topic=soil-science&count=2",
}));

vi.mock("@/stores/authStore",()=>({useAuthStore:()=>({user:{id:mocks.student}})}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams(mocks.searchParams)],
  useLocation: () => ({ state: mocks.fetchQuestions ? null : { questions } }),
}));
vi.mock("@/lib/api", () => ({ api: { post: mocks.apiPost, get: mocks.apiGet } }));
vi.mock("@/utils", () => ({
  cn: (...classes: Array<string | false | null | undefined>) =>
    classes.filter(Boolean).join(" "),
}));
vi.mock("@/components/exam", async () => ({
  ExamLayout: (await import("@/components/exam/ExamLayout")).ExamLayout,
  ExamQuestionCard: (await import("@/components/exam/ExamQuestionCard"))
    .ExamQuestionCard,
}));
vi.mock("@/stores/examStore", () => ({
  useExamStore: Object.assign(() => ({ currentExamType: "wassce" }), {
    getState: () => ({ subjects: [{ slug: "math", id: "math-id" }] }),
  }),
}));
vi.mock("@/stores/themeStore", () => ({
  useThemeStore: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
vi.mock("@/stores/uiStore", () => ({
  useUIStore: () => ({ setDistractionFreeMode: vi.fn() }),
}));
vi.mock("@/stores/usageStore", () => ({
  useUsageStore: () => ({
    dailyUsage: {
      used: 0,
      limit: -1,
      remaining: -1,
      isPremium: true,
      isUnlimited: true,
    },
    fetchDailyUsage: mocks.fetchDailyUsage,
    setUsageFromResponse: mocks.setUsageFromResponse,
    checkLimitReached: mocks.checkLimitReached,
  }),
}));
vi.mock("@/components/subscription", () => ({
  DailyUsageIndicator: () => null,
  LimitReachedModal: () => null,
}));

import ExamModePractice from "./ExamModePractice";

const mounted: Array<{
  container: HTMLDivElement;
  root: ReturnType<typeof createRoot>;
}> = [];

async function renderPage() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ container, root });
  await act(async () => {
    root.render(<ExamModePractice />);
    await Promise.resolve();
  });
  return container;
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim().includes(text),
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  return button;
}

function findLastExactButton(
  container: HTMLElement,
  text: string,
): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll("button")).filter(
    (candidate) => candidate.textContent?.trim() === text,
  );
  const button = buttons.at(-1);
  if (!button) throw new Error(`Button not found: ${text}`);
  return button;
}

function successfulAttempt(explanation: string, attemptId = "attempt_1") {
  return {
    success: true,
    data: {
      attemptId,
      isCorrect: true,
      correctAnswer: "A",
      explanation,
      pointsEarned: 1,
      usage: {
        used: 0,
        limit: -1,
        remaining: -1,
        isUnlimited: true,
        showUpgradePrompt: false,
      },
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  mocks.student="student-a";
  mocks.fetchQuestions = false;
  mocks.apiGet.mockReset();
  mocks.apiPost.mockReset();
  mocks.navigate.mockReset();
  mocks.fetchDailyUsage.mockReset();
  mocks.setUsageFromResponse.mockReset();
  mocks.checkLimitReached.mockReset().mockReturnValue(false);
  mocks.searchParams =
    "mode=drill&subject=wassce-agricultural-science&topic=soil-science&count=2";
});

afterEach(async () => {
  vi.useRealTimers();
  for (const entry of mounted.splice(0)) {
    await act(async () => entry.root.unmount());
    entry.container.remove();
  }
});

describe("ExamModePractice question transition", () => {
  async function closePage(){
    const last=mounted.pop()!;
    await act(async()=>last.root.unmount());
    last.container.remove();
  }
  it("restores progress and marks only for the same student after reopening",async()=>{
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Saved"));
    const page=await renderPage();
    await act(async()=>findButton(page,"Topsoil").click());
    await act(async()=>findButton(page,"Next").click());
    await act(async()=>findLastExactButton(page,"Mark").click());
    await closePage();
    mocks.student="student-b";
    expect((await renderPage()).textContent).toContain("Topsoil");
    await closePage();
    mocks.student="student-a";
    mocks.fetchQuestions=true;
    const restored=await renderPage();
    expect(restored.textContent).toContain("Contour ploughing");
    expect(findLastExactButton(restored,"Marked")).toBeTruthy();
    expect(restored.textContent).toContain("1 of 2 answered");
    expect(mocks.apiGet).not.toHaveBeenCalled();
  });
  it("retries a lost answer receipt with its original request after closing",async()=>{
    mocks.apiPost.mockResolvedValueOnce({success:false,error:"Disconnected"}).mockResolvedValueOnce(successfulAttempt("Saved"));
    await actClick(await renderPage(),"Topsoil");
    await closePage();
    const restored=await renderPage();
    expect(restored.textContent).toContain("Retry submission");
    await actClick(restored,"Retry submission");
    expect(mocks.apiPost.mock.calls[1]).toEqual(mocks.apiPost.mock.calls[0]);
    expect(restored.textContent).toContain("Saved");
  });
  async function actClick(page:HTMLElement,text:string){
    await act(async()=>findButton(page,text).click());
  }
  it("does not submit or trap a student in an expired empty round",async()=>{
    vi.useFakeTimers();
    mocks.searchParams="mode=speed&count=2";
    await renderPage();
    await closePage();
    vi.setSystemTime(Date.now()+22000);
    await renderPage();
    expect(mocks.apiPost).not.toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith("/practice");
    expect(Object.keys(localStorage).filter(k=>k.startsWith("brilla:exam:"))).toHaveLength(0);
  });
  it("counts closed time and replays a failed session once with unchanged receipts",async()=>{
    vi.useFakeTimers();
    mocks.searchParams="mode=speed&count=2";
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Saved"))
      .mockResolvedValueOnce({success:false,error:"offline"})
      .mockResolvedValueOnce({success:true,data:{id:"saved"}});
    await actClick(await renderPage(),"Topsoil");
    await closePage();
    vi.setSystemTime(Date.now()+24000);
    const reopened=await renderPage();
    expect(reopened.textContent).toContain("Retry session save");
    await actClick(reopened,"Bedrock");
    expect(mocks.apiPost).toHaveBeenCalledTimes(2);
    await closePage();
    await renderPage();
    expect(mocks.apiPost.mock.calls[2]).toEqual(mocks.apiPost.mock.calls[1]);
    expect(mocks.navigate).toHaveBeenCalledOnce();
    await closePage();
    expect((await renderPage()).textContent).toContain("0 of 2 answered");
  });
  it("keeps a marked written draft across question jumps and submits it only on check", async () => {
    mocks.fetchQuestions = true;
    mocks.apiGet.mockResolvedValue({ success: true, data: [
      { id: "written", question_type: "short_answer", question_text: "One plus one?" },
      { id: "boolean", question_type: "true_false", question_text: "Is two even?" },
    ] });
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Even"))
      .mockResolvedValueOnce(successfulAttempt("Sum", "written-answer"));
    const page = await renderPage();
    const field = page.querySelector("textarea")!;
    expect(findButton(page, "Check answer").disabled).toBe(true);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, "2");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => findLastExactButton(page, "Mark").click());
    await act(async () => findButton(page, "View All").click());
    await act(async () => findLastExactButton(page, "2").click());
    expect(mocks.apiPost).not.toHaveBeenCalled();
    await act(async () => findButton(page, "True").click());
    expect(mocks.apiPost).toHaveBeenCalledWith("/questions/boolean/attempt",
      expect.objectContaining({ answer: "true" }));
    await act(async () => findButton(page, "Previous").click());
    expect(page.querySelector("textarea")?.value).toBe("2");
    await act(async () => findLastExactButton(page, "Marked").click());
    await act(async () => findButton(page, "Check answer").click());
    expect(mocks.apiPost).toHaveBeenLastCalledWith("/questions/written/attempt",
      expect.objectContaining({ answer: "2" }));
  });

  it("lets students cancel exit before confirming a return to practice", async () => {
    const page = await renderPage();
    const exit = page.querySelector("button")!;
    await act(async () => exit.click());
    await act(async () => findButton(page, "Continue Exam").click());
    expect(mocks.navigate).not.toHaveBeenCalled();
    await act(async () => exit.click());
    await act(async () => findLastExactButton(page, "Exit").click());
    expect(mocks.navigate).toHaveBeenCalledWith("/practice");
  });

  it("does not save an incomplete session during an in-flight answer", async () => {
    let finish!: () => void;
    mocks.apiPost.mockReturnValueOnce(new Promise(resolve => {
      finish = () => resolve(successfulAttempt("Saved"));
    })).mockResolvedValue({ success: true, data: { id: "session" } });
    const page = await renderPage();
    await act(async () => findButton(page, "Topsoil").click());
    await act(async () => findButton(page, "Submit").click());
    if (page.textContent?.includes("Submit Exam?")) {
      await act(async () => findLastExactButton(page, "Submit").click());
    }
    expect(mocks.apiPost).toHaveBeenCalledOnce();
    await act(async () => finish());
    expect(findButton(page, "Next").disabled).toBe(false);
  });

  it("includes the final answer when its receipt arrives after speed expiry", async () => {
    vi.useFakeTimers();
    mocks.searchParams = "mode=speed&count=2";
    let finish!: () => void;
    mocks.apiPost.mockReturnValueOnce(new Promise(resolve => {
      finish = () => resolve(successfulAttempt("Late receipt", "final"));
    })).mockResolvedValue({ success: true, data: { id: "saved" } });
    const page = await renderPage();
    await act(async () => vi.advanceTimersByTimeAsync(10000));
    await act(async () => vi.advanceTimersByTimeAsync(9000));
    await act(async () => findButton(page, "Contour ploughing").click());
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(mocks.apiPost).toHaveBeenCalledOnce();
    await act(async () => finish());
    expect(mocks.apiPost).toHaveBeenLastCalledWith("/practice/sessions",
      expect.objectContaining({ attemptIds: ["final"] }));
    expect(mocks.navigate).toHaveBeenCalledOnce();
  });

  it("submits once on speed expiry and leaves failed saves for manual retry", async () => {
    vi.useFakeTimers();
    mocks.searchParams = "mode=speed&count=2";
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Saved"))
      .mockResolvedValue({ success: false, error: "Offline" });
    const page = await renderPage();
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    await act(async () => findButton(page, "Topsoil").click());
    expect(mocks.apiPost.mock.calls[0][1].timeTaken).toBe(3);
    await act(async () => vi.advanceTimersByTimeAsync(7000));
    expect(page.textContent).toContain("Which practice reduces soil erosion?");
    await act(async () => vi.advanceTimersByTimeAsync(10000));
    expect(mocks.apiPost).toHaveBeenLastCalledWith("/practice/sessions",
      expect.objectContaining({ mode: "speed_race", attemptIds: ["attempt_1"] }));
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(mocks.apiPost).toHaveBeenCalledTimes(2);
    expect(page.textContent).toContain("Retry session save");
  });

  it("falls back from an empty adaptive draw with the same filters", async () => {
    mocks.fetchQuestions = true;
    mocks.searchParams = "adaptive=1&subject=math&count=5&difficulty=hard";
    mocks.apiGet.mockResolvedValueOnce({ success: true, data: { questions: [] } })
      .mockResolvedValueOnce({ success: true, data: [{
        id: "q1", subject_id: "math-id", question_text: "What is 1+1?",
        question_type: "multiple_choice", options: [{ id: "A", text: "Two" }],
      }] });
    const page = await renderPage();
    expect(mocks.apiGet.mock.calls.map(([path]) => path)).toEqual([
      "/adaptive/practice-set?subjectId=math-id&count=5&difficulty=hard",
      "/questions?limit=5&subject=math&difficulty=hard",
    ]);
    expect(page.textContent).toContain("What is 1+1?");
  });

  it("keeps mistake review separate from adaptive draws", async () => {
    mocks.fetchQuestions = true;
    mocks.searchParams = "review=1&adaptive=1&subject=math&topic=a%26b";
    mocks.apiGet.mockResolvedValue({ success: true, data: [] });
    const page = await renderPage();
    expect(mocks.apiGet).toHaveBeenCalledWith("/questions?limit=10&review=1&topic=a%26b&subject=math");
    expect(page.textContent).toContain("No more mistakes");
    await act(async () => findButton(page, "Go Back").click());
    expect(mocks.navigate).toHaveBeenCalledWith("/practice");
  });

  it("submits an answer even when a stale client usage snapshot says the limit is reached", async () => {
    mocks.checkLimitReached.mockReturnValue(true);
    mocks.apiPost.mockResolvedValueOnce({
      success: true,
      data: {
        attemptId: "attempt_1",
        isCorrect: true,
        correctAnswer: "A",
        explanation: "Topsoil contains the greatest concentration of humus.",
        pointsEarned: 1,
        usage: {
          used: 0,
          limit: -1,
          remaining: -1,
          isUnlimited: true,
          showUpgradePrompt: false,
        },
      },
    });

    const container = await renderPage();

    await act(async () => {
      findButton(container, "Topsoil").click();
      await Promise.resolve();
    });

    await vi.waitFor(() => expect(mocks.apiPost).toHaveBeenCalledOnce());
    expect(mocks.apiPost).toHaveBeenCalledWith("/questions/agric-1/attempt", {
      answer: "A",
      timeTaken: expect.any(Number),
      clientRequestId: expect.any(String),
    });
  });

  it("surfaces a failed attempt, allows retry, and advances after the retry succeeds", async () => {
    mocks.apiPost
      .mockResolvedValueOnce({
        success: false,
        error: "Failed to submit answer",
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          attemptId: "attempt_1",
          isCorrect: true,
          correctAnswer: "A",
          explanation: "Topsoil contains the greatest concentration of humus.",
          pointsEarned: 1,
          usage: {
            used: 0,
            limit: -1,
            remaining: -1,
            isUnlimited: true,
            showUpgradePrompt: false,
          },
        },
      });

    const container = await renderPage();
    const firstAnswer = findButton(container, "Topsoil");

    await act(async () => {
      firstAnswer.click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(container.textContent).toContain("Failed to submit answer"),
    );
    expect(findButton(container, "Topsoil").getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(findButton(container, "Next").disabled).toBe(true);

    await act(async () => {
      findButton(container, "Retry submission").click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(findButton(container, "Next").disabled).toBe(false),
    );
    const firstPayload = mocks.apiPost.mock.calls[0][1];
    const retryPayload = mocks.apiPost.mock.calls[1][1];
    expect(retryPayload).toEqual(firstPayload);
    expect(retryPayload.clientRequestId).toEqual(expect.any(String));
    await act(async () => findButton(container, "Next").click());
    expect(container.textContent).toContain("Question 2");
    expect(container.textContent).toContain(
      "Which practice reduces soil erosion?",
    );
  });

  it("creates a new request ID only after a completed answer is revisited", async () => {
    mocks.apiPost
      .mockResolvedValueOnce(
        successfulAttempt(
          "Topsoil contains the greatest concentration of humus.",
          "attempt_1",
        ),
      )
      .mockResolvedValueOnce(
        successfulAttempt(
          "Topsoil contains the greatest concentration of humus.",
          "attempt_2",
        ),
      );

    const container = await renderPage();
    await act(async () => {
      findButton(container, "Topsoil").click();
      await Promise.resolve();
    });
    await vi.waitFor(() =>
      expect(findButton(container, "Next").disabled).toBe(false),
    );
    const firstRequestId = mocks.apiPost.mock.calls[0][1].clientRequestId;

    await act(async () => findButton(container, "Next").click());
    await act(async () => findButton(container, "Previous").click());
    expect(findButton(container, "Next").disabled).toBe(false);
    await act(async () => {
      findButton(container, "Topsoil").click();
      await Promise.resolve();
    });

    await vi.waitFor(() => expect(mocks.apiPost).toHaveBeenCalledTimes(2));
    expect(mocks.apiPost.mock.calls[1][1].clientRequestId).not.toBe(
      firstRequestId,
    );
  });
  it("saves the completed drill before results navigation and retries without losing answers", async () => {
    mocks.apiPost
      .mockResolvedValueOnce(
        successfulAttempt(
          "Topsoil contains the greatest concentration of humus.",
          "attempt_1",
        ),
      )
      .mockResolvedValueOnce(
        successfulAttempt(
          "Contour ploughing slows surface runoff.",
          "attempt_2",
        ),
      )
      .mockResolvedValueOnce({
        success: false,
        error: "Session storage unavailable",
      })
      .mockResolvedValueOnce({ success: true, data: { id: "session-1" } });

    const container = await renderPage();

    await act(async () => {
      findButton(container, "Topsoil").click();
      await Promise.resolve();
    });
    await vi.waitFor(() =>
      expect(findButton(container, "Next").disabled).toBe(false),
    );
    await act(async () => findButton(container, "Next").click());

    await act(async () => {
      findButton(container, "Contour ploughing").click();
      await Promise.resolve();
    });
    await vi.waitFor(() =>
      expect(findButton(container, "Finish").disabled).toBe(false),
    );
    await act(async () => findButton(container, "Finish").click());

    expect(container.textContent).toContain("Submit Exam?");
    expect(container.textContent).toContain("You have answered all questions.");

    await act(async () => {
      findLastExactButton(container, "Submit").click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(container.textContent).toContain("Session storage unavailable"),
    );
    expect(
      mocks.navigate.mock.calls.some(([path]) => path === "/practice/results"),
    ).toBe(false);
    expect(container.textContent).toContain(
      "Your completed answers are still here.",
    );
    expect(container.textContent).toContain("Question 2");
    expect(
      findButton(container, "Contour ploughing").getAttribute("aria-pressed"),
    ).toBe("true");

    const firstSave = mocks.apiPost.mock.calls[2];
    expect(firstSave[0]).toBe("/practice/sessions");
    expect(firstSave[1]).toMatchObject({
      mode: "topic_drill",
      subjectId: "wassce-agricultural-science",
      topicId: "soil-science",
      clientRequestId: expect.any(String),
      attemptIds: ["attempt_1", "attempt_2"],
    });
    expect(firstSave[1]).not.toHaveProperty("subject_id");
    expect(firstSave[1]).not.toHaveProperty("questions_count");
    expect(firstSave[1]).not.toHaveProperty("correct_count");
    expect(firstSave[1]).not.toHaveProperty("total_time");
    expect(firstSave[1]).not.toHaveProperty("questionsCount");
    expect(firstSave[1]).not.toHaveProperty("correctCount");
    expect(firstSave[1]).not.toHaveProperty("totalTime");
    expect(firstSave[1]).not.toHaveProperty("score");

    await act(async () => {
      findButton(container, "Retry session save").click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith(
        "/practice/results",
        expect.objectContaining({
          state: expect.objectContaining({
            totalQuestions: 2,
            correctCount: 2,
            score: 2,
          }),
        }),
      ),
    );
    expect(
      mocks.apiPost.mock.calls.filter(
        ([path]) => path === "/practice/sessions",
      ),
    ).toHaveLength(2);
    expect(mocks.apiPost.mock.calls[3]).toEqual(firstSave);
  });

  it("does not attribute a subject-wide mixed-topic drill to the first question topic", async () => {
    mocks.searchParams =
      "mode=drill&subject=wassce-agricultural-science&count=2";
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Saved")).mockResolvedValueOnce({
      success: true,
      data: { id: "session-subject-wide" },
    });

    const container = await renderPage();
    await actClick(container,"Topsoil");
    await act(async () => findButton(container, "Submit").click());
    expect(container.textContent).toContain("Submit Exam?");

    await act(async () => {
      findLastExactButton(container, "Submit").click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(mocks.apiPost).toHaveBeenCalledWith(
        "/practice/sessions",
        expect.objectContaining({
          subjectId: "wassce-agricultural-science",
          topicId: null,
        }),
      ),
    );
  });

  it("derives the subject for a topic-only drill before saving the session", async () => {
    mocks.searchParams = "mode=drill&topic=soil-science&count=2";
    mocks.apiPost.mockResolvedValueOnce(successfulAttempt("Saved")).mockResolvedValueOnce({
      success: true,
      data: { id: "session-topic-only" },
    });

    const container = await renderPage();
    await actClick(container,"Topsoil");
    await act(async () => findButton(container, "Submit").click());
    expect(container.textContent).toContain("Submit Exam?");

    await act(async () => {
      findLastExactButton(container, "Submit").click();
      await Promise.resolve();
    });

    await vi.waitFor(() =>
      expect(mocks.apiPost).toHaveBeenCalledWith(
        "/practice/sessions",
        expect.objectContaining({
          subjectId: "wassce-agricultural-science",
          topicId: "soil-science",
        }),
      ),
    );
  });
});
