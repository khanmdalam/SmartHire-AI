import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock3,
  Mic,
  MicOff,
  Loader2,
  Play,
  Square,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import { interviewAPI } from "../api";
import Badge from "../components/common/Badge";
import { PageLoader } from "../components/common/Spinner";

const fallbackQuestions = [
  "Tell me about yourself and your experience with full-stack development.",
  "Describe a full-stack feature you designed and delivered from start to finish.",
  "How do you debug a performance bottleneck in a full-stack application?",
  "Tell me about a time you solved a difficult problem while working with a team.",
  "What would you prioritize in your first 30 days in this role?",
  "How would you design a reliable background job workflow for a busy application?",
  "Describe how you investigate a production issue that cannot be reproduced locally.",
  "How do you keep an application secure while integrating a third-party service?",
  "What steps would you take to make a feature accessible to a broad range of users?",
  "How would you test a feature that spans the frontend, API, and database?",
  "Tell me how you would plan a safe migration of a frequently used data model.",
  "How do you decide which technical debt should be addressed first?",
  "Describe a time you received difficult feedback and how you responded.",
  "How do you prioritize when several important tasks have competing deadlines?",
  "Tell me about a time you used evidence to change your initial approach.",
];

const statusStyles = {
  "Not Started": "bg-gray-100 text-gray-700",
  Ready: "bg-blue-100 text-blue-700",
  Answering: "bg-amber-100 text-amber-700",
  Processing: "bg-violet-100 text-violet-700",
  Completed: "bg-green-100 text-green-700",
};

const stopStream = (stream) => {
  if (stream) stream.getTracks().forEach((track) => track.stop());
};

const normalizeTranscript = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();

const getMediaErrorMessage = (error) => {
  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera and microphone permission is required for the AI interview.";
    case "NotFoundError":
      return "No camera or microphone was found. Connect both devices and try again.";
    case "NotReadableError":
    case "TrackStartError":
      return "The camera or microphone is already in use or unavailable. Close other apps using them and try again.";
    case "OverconstrainedError":
      return "The connected camera or microphone cannot be used by this browser.";
    case "SecurityError":
      return "Camera and microphone access is blocked by your browser security settings.";
    default:
      return "Camera and microphone could not be started. Check your devices and try again.";
  }
};

const validateFinalAnalysis = (value) => {
  const scoreFields = [
    "overallScore",
    "technicalScore",
    "communicationScore",
    "problemSolvingScore",
    "relevanceScore",
    "confidenceScore",
    "jobFitScore",
  ];
  const summaryFields = [
    "technicalSummary",
    "communicationSummary",
    "problemSolvingSummary",
    "jobFitSummary",
    "overallFeedback",
  ];
  if (
    !value ||
    typeof value !== "object" ||
    scoreFields.some(
      (field) =>
        typeof value[field] !== "number" ||
        !Number.isFinite(value[field]) ||
        Number(value[field]) < 0 ||
        Number(value[field]) > 100,
    ) ||
    summaryFields.some(
      (field) => typeof value[field] !== "string" || !value[field].trim(),
    ) ||
    !["Strong Hire", "Hire", "Hold", "Reject"].includes(value.recommendation) ||
    !Array.isArray(value.strengths) ||
    !Array.isArray(value.areasToImprove) ||
    !Array.isArray(value.questionAnalysis) ||
    value.questionAnalysis.some(
      (item) =>
        !item ||
        typeof item.question !== "string" ||
        typeof item.answer !== "string" ||
        typeof item.score !== "number" ||
        !Number.isFinite(item.score) ||
        Number(item.score) < 0 ||
        Number(item.score) > 100 ||
        ["evaluation", "strength", "improvement"].some(
          (field) => typeof item[field] !== "string",
        ),
    )
  ) {
    return null;
  }
  return value;
};

export default function AiInterviewSessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const speechRunRef = useRef(0);
  const spokenQuestionsRef = useRef(new Set());
  const timerRef = useRef(null);
  const recordingStartRef = useRef(0);
  const endingRef = useRef(false);
  const recognitionRef = useRef(null);
  const recognitionSessionRef = useRef(0);
  const recognitionRestartCountRef = useRef(0);
  const recognitionRestartWindowRef = useRef(0);
  const transcriptRef = useRef("");
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const isRecordingRef = useRef(false);
  const recognitionStopRequestedRef = useRef(false);
  const recognitionEndRef = useRef(null);
  const recognitionRestartTimerRef = useRef(null);
  const conversationHistoryRef = useRef([]);
  const [interview, setInterview] = useState(null);
  const [questions, setQuestions] = useState(fallbackQuestions);
  const [questionLimit, setQuestionLimit] = useState(5);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [phase, setPhase] = useState("INTRODUCTION");
  const [introQuestion, setIntroQuestion] = useState("");
  const [promptText, setPromptText] = useState("");
  const [status, setStatus] = useState("Not Started");
  const [loading, setLoading] = useState(true);
  const [mediaError, setMediaError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [recordedAnswers, setRecordedAnswers] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedAnswer, setRecordedAnswer] = useState(null);
  const [answerTranscript, setAnswerTranscript] = useState("");
  const [answerAnalysis, setAnswerAnalysis] = useState(null);
  const [transcriptionError, setTranscriptionError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [isPreparingNextQuestion, setIsPreparingNextQuestion] = useState(false);
  const [adaptiveQuestionError, setAdaptiveQuestionError] = useState("");
  const [isClosing, setIsClosing] = useState(false);
  const [finalAnalysis, setFinalAnalysis] = useState(null);
  const [finalAnalysisError, setFinalAnalysisError] = useState("");
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(
    "Analyzing interview responses...",
  );

  useEffect(() => {
    let active = true;

    const loadSession = async () => {
      try {
        const response = await interviewAPI.getOne(id);
        const session = response.data.data;
        if (!active) return;
        setInterview(session);
        const count = [5, 10, 15].includes(Number(session.questionCount))
          ? Number(session.questionCount)
          : 5;
        setQuestionLimit(count);
        setQuestions(fallbackQuestions.slice(0, count));
        const savedAnswers = (session.aiInterview?.answers || []).map(
          (answer) => ({
            ...answer,
            answerTranscript: answer.answerTranscript || "",
            questionNumber: Number(answer.questionNumber) || 0,
          }),
        );
        const savedHistory = session.aiInterview?.conversationHistory || [];
        setAnswers(savedAnswers);
        conversationHistoryRef.current = savedHistory;
        if (session.status === "completed") {
          setPhase("COMPLETED");
          setQuestionIndex(Math.max(0, count - 1));
          setStatus("Completed");
          const savedAnalysis = validateFinalAnalysis(session.aiAnalysis);
          if (savedAnalysis) {
            setFinalAnalysis(savedAnalysis);
          } else {
            setFinalAnalysisError(
              "AI analysis could not be completed. Please try again.",
            );
          }
        }
      } catch (error) {
        toast.error(
          error.response?.data?.message || "Failed to load interview",
        );
        navigate("/interviews", { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSession();
    return () => {
      active = false;
      endingRef.current = true;
      speechRunRef.current += 1;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
      isRecordingRef.current = false;
      recognitionStopRequestedRef.current = true;
      if (recognitionRestartTimerRef.current) {
        window.clearTimeout(recognitionRestartTimerRef.current);
      }
      if (recognitionEndRef.current) recognitionEndRef.current();
      if (recognitionRef.current) recognitionRef.current.stop();
      if (recorderRef.current?.state === "recording")
        recorderRef.current.stop();
      stopStream(streamRef.current);
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [id, navigate]);

  useEffect(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraReady]);

  const stopSpeech = () => {
    speechRunRef.current += 1;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const speakText = (text) =>
    new Promise((resolve) => {
      if (
        !text ||
        !window.speechSynthesis ||
        !window.SpeechSynthesisUtterance
      ) {
        setIsSpeaking(false);
        resolve(false);
        return;
      }

      const runId = speechRunRef.current + 1;
      speechRunRef.current = runId;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const finish = (spoken) => {
        if (speechRunRef.current === runId) setIsSpeaking(false);
        resolve(spoken);
      };
      utterance.onstart = () => {
        if (speechRunRef.current === runId) setIsSpeaking(true);
      };
      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    });

  const speakQuestion = (question) => {
    if (!question || spokenQuestionsRef.current.has(question)) return;
    spokenQuestionsRef.current.add(question);
    void speakText(question);
  };

  const getCurrentQuestion = () =>
    phase === "INTRODUCTION" ? introQuestion : questions[questionIndex];

  const getConversationContext = () => ({
    candidate: {
      fullName: interview?.candidateId?.fullName,
      currentTitle: interview?.candidateId?.currentTitle,
      skills:
        interview?.candidateId?.latestResume?.skills ||
        interview?.candidateId?.skills,
      resume: interview?.candidateId?.latestResume || null,
    },
    job: {
      title: interview?.jobId?.title,
      description: interview?.jobId?.description,
      requiredSkills: interview?.jobId?.requiredSkills,
    },
    interviewRound: interview?.round || "Technical",
    questionCount: questionLimit,
    conversationHistory: conversationHistoryRef.current,
  });

  const requestMedia = async () => {
    setMediaError("");
    const existingStream = streamRef.current;
    if (
      existingStream?.active &&
      existingStream.getVideoTracks().length &&
      existingStream.getAudioTracks().length
    ) {
      return true;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError(
        "Your browser does not support camera and microphone access. Use a current browser on HTTPS or localhost.",
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      const hasCamera = stream.getVideoTracks().length > 0;
      const hasMicrophone = stream.getAudioTracks().length > 0;
      if (!hasCamera || !hasMicrophone) {
        stopStream(stream);
        setMediaError(
          !hasCamera
            ? "No camera was found. Connect a camera and try again."
            : "No microphone was found. Connect a microphone and try again.",
        );
        return false;
      }

      stopStream(streamRef.current);
      streamRef.current = stream;
      setCameraReady(true);
      setMicReady(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      return true;
    } catch (error) {
      setCameraReady(false);
      setMicReady(false);
      setMediaError(getMediaErrorMessage(error));
      return false;
    }
  };

  const getSpeechRecognition = () =>
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const publishTranscript = () => {
    const transcript = normalizeTranscript(
      `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
    );
    transcriptRef.current = transcript;
    setAnswerTranscript(transcript);
  };

  const validateAnalysis = (value) => {
    if (!value || typeof value !== "object") return null;
    const scoreFields = [
      "relevanceScore",
      "technicalScore",
      "communicationScore",
      "clarityScore",
    ];
    if (
      scoreFields.some(
        (field) =>
          !Number.isFinite(Number(value[field])) ||
          Number(value[field]) < 0 ||
          Number(value[field]) > 100,
      ) ||
      !Array.isArray(value.strengths) ||
      !Array.isArray(value.weaknesses) ||
      typeof value.feedback !== "string"
    ) {
      return null;
    }
    return {
      relevanceScore: Number(value.relevanceScore),
      technicalScore: Number(value.technicalScore),
      communicationScore: Number(value.communicationScore),
      clarityScore: Number(value.clarityScore),
      strengths: value.strengths.filter((item) => typeof item === "string"),
      weaknesses: value.weaknesses.filter((item) => typeof item === "string"),
      feedback: value.feedback,
    };
  };

  const startSpeechRecognition = () => {
    const Recognition = getSpeechRecognition();
    recognitionSessionRef.current += 1;
    const session = recognitionSessionRef.current;
    recognitionRestartCountRef.current = 0;
    recognitionRestartWindowRef.current = Date.now();
    if (recognitionRestartTimerRef.current) {
      window.clearTimeout(recognitionRestartTimerRef.current);
      recognitionRestartTimerRef.current = null;
    }
    transcriptRef.current = "";
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    recognitionStopRequestedRef.current = false;
    setAnswerTranscript("");
    setTranscriptionError("");
    if (!Recognition) {
      setTranscriptionError(
        "Speech recognition is unavailable in this browser. Your answer cannot be transcribed.",
      );
      return;
    }

    const startRecognitionInstance = () => {
      if (
        session !== recognitionSessionRef.current ||
        recognitionStopRequestedRef.current ||
        !isRecordingRef.current ||
        endingRef.current ||
        recognitionRef.current
      ) return;

      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onstart = () => {
        if (session === recognitionSessionRef.current) {
          setTranscriptionError("");
          console.log("[AI INTERVIEW] Speech recognition started");
        }
      };
      recognition.onresult = (event) => {
        if (session !== recognitionSessionRef.current) return;
        recognitionRestartCountRef.current = 0;
        for (
          let index = event.resultIndex;
          index < event.results.length;
          index += 1
        ) {
          const result = event.results[index];
          const text = normalizeTranscript(result[0]?.transcript);
          if (!text) continue;
          if (result.isFinal) {
            finalTranscriptRef.current = normalizeTranscript(
              `${finalTranscriptRef.current} ${text}`,
            );
          }
        }
        interimTranscriptRef.current = Array.from(
          { length: event.results.length },
          (_, index) => event.results[index],
        )
          .filter((result) => !result.isFinal)
          .map((result) => normalizeTranscript(result[0]?.transcript))
          .filter(Boolean)
          .join(" ");
        publishTranscript();
      };
      recognition.onerror = (event) => {
        if (session !== recognitionSessionRef.current) return;
        console.warn("[AI INTERVIEW] Speech recognition error:", event.error);
        if (event.error === "phrases-not-supported") {
          setTranscriptionError(
            "Basic speech recognition is active. Phrase hints are not supported by this browser.",
          );
        } else if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed" ||
          event.error === "audio-capture" ||
          event.error === "language-not-supported"
        ) {
          recognitionStopRequestedRef.current = true;
          setTranscriptionError(
            event.error === "audio-capture"
              ? "Speech recognition cannot access the microphone. The interview recording is still active; check microphone access and record the answer again."
              : "Speech recognition is unavailable or not permitted in this browser. The interview recording is still active.",
          );
        } else if (event.error === "network") {
          setTranscriptionError(
            "Speech recognition lost its network connection. Trying again while the interview recording remains active.",
          );
        } else if (event.error === "no-speech") {
          setTranscriptionError(
            "Speech recognition did not detect speech. Check that the selected microphone is receiving your voice; reconnecting while recording continues.",
          );
        } else if (event.error !== "aborted") {
          setTranscriptionError(
            `Speech recognition failed (${event.error}). The interview recording is still active.`,
          );
        }
      };
      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        if (session !== recognitionSessionRef.current) return;
        if (recognitionStopRequestedRef.current) {
          const finish = recognitionEndRef.current;
          recognitionEndRef.current = null;
          finish?.();
        } else if (isRecordingRef.current && !endingRef.current) {
          recognitionRestartCountRef.current += 1;
          const restartWindowElapsed =
            Date.now() - recognitionRestartWindowRef.current > 30000;
          if (restartWindowElapsed) {
            recognitionRestartWindowRef.current = Date.now();
            recognitionRestartCountRef.current = 1;
          }
          if (recognitionRestartCountRef.current > 10) {
            recognitionStopRequestedRef.current = true;
            setTranscriptionError(
              "Speech recognition could not reconnect after several attempts. The interview recording is still active; check your microphone and network, then try the answer again.",
            );
            return;
          }
          const pendingTranscript = normalizeTranscript(
            interimTranscriptRef.current,
          );
          if (pendingTranscript) {
            finalTranscriptRef.current = normalizeTranscript(
              `${finalTranscriptRef.current} ${pendingTranscript}`,
            );
          }
          interimTranscriptRef.current = "";
          publishTranscript();
          if (recognitionRestartTimerRef.current) {
            window.clearTimeout(recognitionRestartTimerRef.current);
          }
          recognitionRestartTimerRef.current = window.setTimeout(() => {
            recognitionRestartTimerRef.current = null;
            startRecognitionInstance();
          }, Math.min(250 * 2 ** (recognitionRestartCountRef.current - 1), 4000));
        }
      };
      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (error) {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        recognitionStopRequestedRef.current = true;
        setTranscriptionError(
          error?.name === "InvalidStateError"
            ? "Speech recognition could not restart safely. The interview recording is still active; record the answer again before continuing."
            : "Speech recognition could not be started. The interview recording is still active.",
        );
      }
    };

    startRecognitionInstance();
  };

  const stopSpeechRecognition = async () => {
    recognitionStopRequestedRef.current = true;
    if (recognitionRestartTimerRef.current) {
      window.clearTimeout(recognitionRestartTimerRef.current);
      recognitionRestartTimerRef.current = null;
    }

    const recognition = recognitionRef.current;
    if (recognition) {
      await new Promise((resolve) => {
        let completed = false;
        const finish = () => {
          if (completed) return;
          completed = true;
          window.clearTimeout(timeout);
          recognitionEndRef.current = null;
          resolve();
        };
        const timeout = window.setTimeout(finish, 2000);
        recognitionEndRef.current = finish;
        try {
          recognition.stop();
        } catch {
          finish();
        }
      });
    }

    recognitionRef.current = null;
    finalTranscriptRef.current = normalizeTranscript(
      `${finalTranscriptRef.current} ${interimTranscriptRef.current}`,
    );
    interimTranscriptRef.current = "";
    publishTranscript();
    return transcriptRef.current;
  };

  const analyzeRecordedAnswer = async (
    transcript,
    duration,
    question,
    answerPhase,
  ) => {
    if (!transcript.trim()) {
      setAnalysisError(
        "No speech was detected. Please record the answer again before continuing.",
      );
      setIsAnalyzing(false);
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError("");
    console.log("[AI INTERVIEW] Answer submitted to backend:", transcript);
    try {
      const response = await interviewAPI.analyzeAnswer({
        question,
        answerTranscript: transcript,
        candidate: {
          fullName: interview?.candidateId?.fullName,
          currentTitle: interview?.candidateId?.currentTitle,
          skills:
            interview?.candidateId?.latestResume?.skills ||
            interview?.candidateId?.skills,
        },
        job: {
          title: interview?.jobId?.title,
          description: interview?.jobId?.description,
          requiredSkills: interview?.jobId?.requiredSkills,
        },
      });
      const analysis = validateAnalysis(response.data.data);
      if (!analysis) throw new Error("invalid-analysis");
      const answer = {
        question,
        answerTranscript: transcript,
        duration,
        questionNumber: answerPhase === "INTRODUCTION" ? 0 : questionIndex + 1,
        analysis,
      };
      if (answerPhase !== "INTRODUCTION") {
        setAnswers((previous) => [
          ...previous.filter(
            (item) => item.questionNumber !== answer.questionNumber,
          ),
          answer,
        ]);
      }
      setAnswerAnalysis(analysis);
    } catch (error) {
      setAnalysisError(
        error.response?.data?.message ||
          "AI answer analysis failed. Check your connection and try again.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStartInterview = async () => {
    if (isStarting || status !== "Not Started") return;
    setIsStarting(true);
    const ready = await requestMedia();
    if (!ready) {
      setIsStarting(false);
      return;
    }

    endingRef.current = false;
    setStatus("Ready");
    setAdaptiveQuestionError("");
    const candidateName = interview?.candidateId?.fullName || "there";
    const jobTitle = interview?.jobId?.title || "this position";
    let welcomeMessage = `Hello ${candidateName}, welcome to your interview for the ${jobTitle} position. I hope you are doing well. Please make sure your camera and microphone are working.`;
    let question = "Let's begin. Could you please introduce yourself?";
    try {
      const response = await interviewAPI.generateConversationTurn({
        ...getConversationContext(),
        stage: "opening",
        questionNumber: 0,
      });
      welcomeMessage = response.data.data.message;
      question = response.data.data.question;
    } catch (error) {
      const details = error.response?.data?.details;
      setAdaptiveQuestionError(
        import.meta.env.DEV && details
          ? `Gemini opening failed; the fallback greeting is in use. ${details}`
          : "Gemini opening failed; the fallback greeting is in use.",
      );
    }

    setPhase("INTRODUCTION");
    setIntroQuestion(question);
    setPromptText(`${welcomeMessage} ${question}`);
    setIsStarting(false);
    await speakText(welcomeMessage);
    if (!endingRef.current) await speakText(question);
  };

  const handleStartAnswer = async () => {
    if (isSpeaking || recordedAnswer) return;
    if (!(await requestMedia())) return;

    if (!window.MediaRecorder) {
      setMediaError("Recording is not supported by this browser.");
      return;
    }

    chunksRef.current = [];
    setAnswerAnalysis(null);
    setAnalysisError("");
    const answerPhase = phase;
    const question = getCurrentQuestion();
    isRecordingRef.current = true;
    startSpeechRecognition();
    setRecordingSeconds(0);
    setIsRecording(true);
    recordingStartRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      setRecordingSeconds(
        Math.floor((Date.now() - recordingStartRef.current) / 1000),
      );
    }, 250);
    const recorder = new MediaRecorder(streamRef.current);
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      isRecordingRef.current = false;
      const finalTranscript = await stopSpeechRecognition();
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
      const duration = Math.max(
        recordingSeconds,
        Math.floor((Date.now() - recordingStartRef.current) / 1000),
      );
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      setRecordedAnswers((previous) => [...previous, blob]);
      if (!endingRef.current) {
        console.log("[AI INTERVIEW] Final transcript:", finalTranscript);
        const answer = {
          question,
          answerTranscript: finalTranscript,
          duration,
          questionNumber:
            answerPhase === "INTRODUCTION" ? 0 : questionIndex + 1,
        };
        if (answerPhase !== "INTRODUCTION") {
          setAnswers((previous) => [
            ...previous.filter(
              (item) => item.questionNumber !== answer.questionNumber,
            ),
            answer,
          ]);
        }
        setRecordedAnswer({ blob, duration });
        setAnswerTranscript(finalTranscript);
        setRecordingSeconds(duration);
        setIsRecording(false);
        setStatus("Ready");
        analyzeRecordedAnswer(
          finalTranscript,
          duration,
          question,
          answerPhase,
        );
      }
    };
    recorder.start();
    recorderRef.current = recorder;
    setStatus("Answering");
  };

  const handleStopAnswer = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    } else {
      isRecordingRef.current = false;
      void stopSpeechRecognition();
      setIsRecording(false);
      setStatus("Ready");
    }
  };

  const handleRecordAgain = () => {
    transcriptRef.current = "";
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setRecordedAnswer(null);
    setAnswerTranscript("");
    setAnswerAnalysis(null);
    setTranscriptionError("");
    setAnalysisError("");
    setRecordingSeconds(0);
    setStatus("Ready");
  };

  const generateFinalAnalysis = async (
    answerEntries = answers,
    conversationHistory = conversationHistoryRef.current,
  ) => {
    setIsFinalizing(true);
    setAnalysisStage("Analyzing interview responses...");
    setFinalAnalysisError("");
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      setAnalysisStage("Generating AI interview report...");
      const response = await interviewAPI.analyzeInterview({
        interviewId: id,
        answers: answerEntries.map((answer, index) => ({
          question: answer.question,
          answerTranscript: answer.answerTranscript,
          questionNumber: answer.questionNumber || index + 1,
          phase: answer.phase || "",
          duration: answer.duration || 0,
        })),
        conversationHistory: conversationHistory.map((turn) => ({
          question: turn.question || "",
          answerTranscript: turn.answerTranscript || "",
          questionNumber: turn.questionNumber || 0,
          phase: turn.phase || "",
          duration: turn.duration || 0,
        })),
      });
      const analysis = validateFinalAnalysis(response.data.data);
      if (!analysis) throw new Error("invalid-analysis");
      setFinalAnalysis(analysis);
      setInterview((current) => ({
        ...current,
        status: "completed",
        aiAnalysis: analysis,
      }));
    } catch (error) {
      setFinalAnalysisError(
        error.response?.data?.message ||
          "AI analysis could not be completed. Please try again.",
      );
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleNextQuestion = async () => {
    if (isPreparingNextQuestion || isClosing || isFinalizing || isAnalyzing)
      return;

    const activePhase = phase;
    const currentQuestionText = getCurrentQuestion();
    const latestTranscript = (
      transcriptRef.current ||
      answerTranscript ||
      ""
    ).trim();
    if (!latestTranscript) {
      setAnalysisError(
        "No speech was detected. Please record the answer again before continuing.",
      );
      return;
    }
    const currentAnswer = {
      phase: activePhase,
      question: currentQuestionText,
      answerTranscript: latestTranscript,
      duration: recordedAnswer?.duration || recordingSeconds,
      questionNumber: activePhase === "INTRODUCTION" ? 0 : questionIndex + 1,
      ...(answerAnalysis ? { analysis: answerAnalysis } : {}),
    };

    if (activePhase === "INTRODUCTION") {
      conversationHistoryRef.current = [
        ...conversationHistoryRef.current,
        currentAnswer,
      ];
      setIsPreparingNextQuestion(true);
      setAdaptiveQuestionError("");
      setStatus("Processing");
      let acknowledgment =
        "Thank you for introducing yourself. Let's explore your most relevant experience.";
      let nextQuestion = questions[0] || fallbackQuestions[0];
      let nextPhase = "RESUME_DISCUSSION";
      const nextQuestionNumber = 1;
      const conversationContext = {
        ...getConversationContext(),
        stage: "introduction",
        questionNumber: nextQuestionNumber,
        currentPhase: activePhase,
        currentQuestion: currentQuestionText,
        latestAnswer: currentAnswer,
        previousAnswers: conversationHistoryRef.current,
        candidateAnswer: latestTranscript,
      };

      try {
        const response =
          await interviewAPI.generateConversationTurn(conversationContext);
        const generatedTurn = response.data.data;
        acknowledgment = generatedTurn.message;
        nextQuestion = generatedTurn.question;
        nextPhase = generatedTurn.phase;
      } catch (error) {
        setAdaptiveQuestionError(
          error.response?.data?.message ||
            "AI could not prepare the next turn. A prepared question will be used.",
        );
      }

      if (endingRef.current) return;
      setQuestions((previous) => {
        const updated = [...previous];
        updated[0] = nextQuestion;
        return updated.slice(0, questionLimit);
      });
      setQuestionIndex(0);
      setPhase(nextPhase);
      setPromptText(`${acknowledgment} ${nextQuestion}`);
      setRecordedAnswer(null);
      transcriptRef.current = "";
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      setAnswerTranscript("");
      setAnswerAnalysis(null);
      setTranscriptionError("");
      setAnalysisError("");
      setRecordingSeconds(0);
      setIsPreparingNextQuestion(false);
      setStatus("Ready");
      await speakText(`${acknowledgment} ${nextQuestion}`);
      return;
    }

    const previousAnswers = answers
      .filter((item) => item.questionNumber < questionIndex + 1)
      .sort((left, right) => left.questionNumber - right.questionNumber);
    setAnswers((previous) => [
      ...previous.filter((item) => item.questionNumber !== questionIndex + 1),
      currentAnswer,
    ]);

    stopSpeech();
    if (questionIndex >= questionLimit - 1) {
      const completedAnswers = [...previousAnswers, currentAnswer].slice(
        0,
        questionLimit,
      );
      conversationHistoryRef.current = [
        ...conversationHistoryRef.current,
        currentAnswer,
      ];
      setStatus("Processing");
      setPhase("CLOSING");
      setIsClosing(true);
      setFinalAnalysisError("");

      let closingMessage =
        "Thank you for taking the time to speak with me today. That concludes the interview. Your responses will now be evaluated.";
      try {
        const response = await interviewAPI.generateConversationTurn({
          ...getConversationContext(),
          stage: "closing",
          questionNumber: questionLimit,
          currentPhase: activePhase,
          currentQuestion: currentQuestionText,
          latestAnswer: currentAnswer,
          previousAnswers: conversationHistoryRef.current,
          candidateAnswer: latestTranscript,
        });
        closingMessage = response.data.data.message;
      } catch (error) {
        setAdaptiveQuestionError(
          error.response?.data?.message ||
            "AI closing could not be generated. A standard closing will be used.",
        );
      }

      setPromptText(closingMessage);
      await speakText(closingMessage);
      if (endingRef.current) return;
      setPhase("COMPLETED");
      setIsClosing(false);
      setStatus("Completed");
      await generateFinalAnalysis(
        completedAnswers,
        conversationHistoryRef.current,
      );
      return;
    }

    const nextIndex = questionIndex + 1;
    let nextQuestion = fallbackQuestions[nextIndex] || fallbackQuestions[0];
    let acknowledgment = "Thank you for sharing that. Let's continue.";
    let nextPhase = "TECHNICAL";
    conversationHistoryRef.current = [
      ...conversationHistoryRef.current,
      currentAnswer,
    ];
    setIsPreparingNextQuestion(true);
    setAdaptiveQuestionError("");
    setStatus("Processing");

    const nextQuestionNumber = questionIndex + 2;
    const conversationContext = {
      ...getConversationContext(),
      stage: "question",
      questionNumber: nextQuestionNumber,
      currentPhase: activePhase,
      currentQuestion: currentQuestionText,
      latestAnswer: currentAnswer,
      previousAnswers: conversationHistoryRef.current,
      candidateAnswer: latestTranscript,
    };

    if (latestTranscript) {
      try {
        const response =
          await interviewAPI.generateConversationTurn(conversationContext);
        const generatedQuestion = response.data.data;
        if (
          typeof generatedQuestion?.question === "string" &&
          generatedQuestion.question.trim()
        ) {
          nextQuestion = generatedQuestion.question.trim();
          acknowledgment = generatedQuestion.message;
          nextPhase = generatedQuestion.phase;
        } else {
          throw new Error("invalid-conversation-turn");
        }
      } catch (error) {
        setAdaptiveQuestionError(
          error.response?.data?.message ||
            "AI could not prepare a follow-up. Continuing with the next question.",
        );
      }
    } else {
      setAdaptiveQuestionError(
        "No transcript was available, so the prepared fallback question will be used.",
      );
    }

    if (endingRef.current) return;
    setQuestions((previous) => {
      const updated = [...previous];
      updated[nextIndex] = nextQuestion;
      return updated.slice(0, questionLimit);
    });
    setQuestionIndex(nextIndex);
    setPhase(nextPhase);
    setPromptText(`${acknowledgment} ${nextQuestion}`);
    setRecordedAnswer(null);
    transcriptRef.current = "";
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setAnswerTranscript("");
    setAnswerAnalysis(null);
    setTranscriptionError("");
    setAnalysisError("");
    setRecordingSeconds(0);
    setIsPreparingNextQuestion(false);
    setStatus("Ready");
    await speakText(`${acknowledgment} ${nextQuestion}`);
  };

  const handleEndInterview = () => {
    endingRef.current = true;
    stopSpeech();
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    isRecordingRef.current = false;
    void stopSpeechRecognition();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
    setMicReady(false);
    setIsRecording(false);
    setStatus("Completed");
  };

  if (loading) return <PageLoader />;

  const candidateName = interview?.candidateId?.fullName || "Candidate";
  const jobTitle = interview?.jobId?.title || "Role";
  if (status === "Completed") {
    const scoreBreakdown = [
      ["Technical Skills", finalAnalysis?.technicalScore],
      ["Communication", finalAnalysis?.communicationScore],
      ["Problem Solving", finalAnalysis?.problemSolvingScore],
      ["Answer Relevance", finalAnalysis?.relevanceScore],
      ["Confidence", finalAnalysis?.confidenceScore],
      ["Job Fit", finalAnalysis?.jobFitScore],
    ];
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => navigate("/interviews")}
              className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Interviews
            </button>
            <p className="text-sm font-semibold text-primary-600">
              SmartHire AI
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Final AI Interview Report
            </h1>
          </div>
          <Badge value="Completed" className={statusStyles.Completed} />
        </div>

        <section className="card p-5">
          <h2 className="font-semibold text-gray-900">Candidate Information</h2>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-gray-500">Candidate</p>
              <p className="mt-1 font-medium text-gray-900">{candidateName}</p>
            </div>
            <div>
              <p className="text-gray-500">Job Title</p>
              <p className="mt-1 font-medium text-gray-900">{jobTitle}</p>
            </div>
            <div>
              <p className="text-gray-500">Interview Round</p>
              <p className="mt-1 font-medium text-gray-900">
                {interview?.round || "—"}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Interview Date · Questions</p>
              <p className="mt-1 font-medium text-gray-900">
                {interview?.date
                  ? new Date(interview.date).toLocaleDateString()
                  : "—"}{" "}
                · {interview?.questionCount || questionLimit}
              </p>
            </div>
          </div>
        </section>

        {isFinalizing && (
          <section
            className="card flex items-center gap-3 p-5 text-sm text-primary-700"
            aria-live="polite"
          >
            <Loader2 className="h-5 w-5 animate-spin" />
            {analysisStage}
          </section>
        )}

        {finalAnalysisError && (
          <section className="card space-y-3 p-5">
            <p role="alert" className="text-sm text-red-700">
              {finalAnalysisError}
            </p>
            <button
              type="button"
              onClick={() =>
                generateFinalAnalysis(answers, conversationHistoryRef.current)
              }
              disabled={isFinalizing}
              className="btn-primary inline-flex items-center gap-2"
            >
              {isFinalizing && <Loader2 className="h-4 w-4 animate-spin" />}
              Retry Analysis
            </button>
          </section>
        )}

        {finalAnalysis && (
          <>
            <section className="card grid gap-5 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                  Overall Score
                </p>
                <p className="mt-1 text-5xl font-bold text-primary-700">
                  {finalAnalysis.overallScore}
                  <span className="text-2xl font-medium text-gray-400">
                    {" "}
                    / 100
                  </span>
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                  Recommendation
                </p>
                <span className="mt-2 inline-flex rounded-full bg-primary-50 px-4 py-2 text-lg font-bold text-primary-700">
                  {finalAnalysis.recommendation}
                </span>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="font-semibold text-gray-900">Score Breakdown</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {scoreBreakdown.map(([label, score]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-gray-100 bg-gray-50 p-4"
                  >
                    <p className="text-sm text-gray-500">{label}</p>
                    <p className="mt-1 text-2xl font-semibold text-gray-900">
                      {score}
                      <span className="ml-1 text-sm font-normal text-gray-400">
                        / 100
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="card space-y-5 p-5">
              <h2 className="font-semibold text-gray-900">AI Summary</h2>
              {[
                ["Technical Summary", finalAnalysis.technicalSummary],
                ["Communication Summary", finalAnalysis.communicationSummary],
                ["Problem Solving Summary", finalAnalysis.problemSolvingSummary],
                ["Job Fit Summary", finalAnalysis.jobFitSummary],
                ["Overall Feedback", finalAnalysis.overallFeedback],
              ].map(([heading, summary]) => (
                <div key={heading}>
                  <h3 className="text-sm font-semibold text-gray-800">
                    {heading}
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-600">
                    {summary}
                  </p>
                </div>
              ))}
            </section>

            <section className="card grid gap-5 p-5 md:grid-cols-2">
              {[
                ["Strengths", finalAnalysis.strengths],
                ["Areas to Improve", finalAnalysis.areasToImprove],
              ].map(([heading, items]) => (
                <div key={heading}>
                  <h2 className="font-semibold text-gray-900">{heading}</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-600">
                    {items.map((item, index) => (
                      <li key={`${heading}-${index}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            <section className="card space-y-4 p-5">
              <h2 className="font-semibold text-gray-900">
                Question-by-Question Review
              </h2>
              {finalAnalysis.questionAnalysis.map((item, index) => (
                <article
                  key={`${item.question}-${index}`}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  <div
                    className={`flex items-start justify-between gap-3 ${
                      index === 4 ? "flex-nowrap" : "flex-wrap"
                    }`}
                  >
                    <h3
                      className={`font-semibold text-gray-900 ${
                        index === 4 ? "min-w-0 flex-1" : ""
                      }`}
                    >
                      Question {index + 1}: {item.question}
                    </h3>
                    <span
                      className={`rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700 ${
                        index === 4 ? "shrink-0" : ""
                      }`}
                    >
                      {item.score} / 100
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                    <span className="font-medium">Candidate answer: </span>
                    {item.answer}
                  </p>
                  <div className="mt-4 grid gap-4 text-sm md:grid-cols-3">
                    {[
                      ["AI Evaluation", item.evaluation],
                      ["Strength", item.strength],
                      ["Improvement", item.improvement],
                    ].map(([heading, detail]) => (
                      <div key={heading}>
                        <p className="font-semibold text-gray-800">{heading}</p>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-gray-600">
                          {detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </div>
    );
  }

  const progress =
    phase === "INTRODUCTION"
      ? 0
      : (Math.min(questionIndex + 1, questionLimit) / questionLimit) * 100;
  const canAdvance = Boolean(
    phase === "INTRODUCTION"
      ? answerTranscript.trim() || transcriptRef.current.trim()
      : answerTranscript.trim() || transcriptRef.current.trim(),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-5 md:flex-row md:items-start md:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/interviews")}
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Interviews
          </button>
          <p className="text-sm font-semibold text-primary-600">SmartHire AI</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            AI Video Interview
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {candidateName} · {jobTitle}
          </p>
        </div>
        <Badge value={status} className={statusStyles[status]} />
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-semibold text-gray-800">
            {phase === "INTRODUCTION"
              ? "Introduction"
              : `Question ${Math.min(questionIndex + 1, questionLimit)} of ${questionLimit}`}
          </span>
          <span className="text-gray-500">
            {Math.round(progress)}% complete
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-primary-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <section className="card p-6">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-primary-600">
            <Clock3 className="h-4 w-4" /> AI Question
          </div>
          <p className="mt-6 text-xl font-semibold leading-relaxed text-gray-900">
            {promptText || "Start Interview to begin."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            {isSpeaking && (
              <span className="inline-flex items-center gap-2 text-primary-600">
                <Volume2 className="h-4 w-4" /> AI is speaking...
              </span>
            )}
            <button
              type="button"
              onClick={() => void speakText(promptText)}
              className="btn-secondary"
              disabled={isSpeaking}
            >
              <Volume2 className="h-4 w-4" /> Replay Question
            </button>
          </div>
          <p className="mt-6 text-sm text-gray-500">
            Take a moment to organize your thoughts, then start your answer when
            ready.
          </p>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold text-gray-800">Your video</h2>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                {micReady ? (
                  <Mic className="h-4 w-4 text-green-600" />
                ) : (
                  <MicOff className="h-4 w-4" />
                )}{" "}
                Microphone {micReady ? "ON" : "OFF"}
              </span>
              <span className="inline-flex items-center gap-1">
                {cameraReady ? (
                  <Video className="h-4 w-4 text-green-600" />
                ) : (
                  <VideoOff className="h-4 w-4" />
                )}{" "}
                Camera {cameraReady ? "ON" : "OFF"}
              </span>
            </div>
          </div>
          <div className="relative aspect-video bg-gray-900">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-gray-300">
                <Camera className="h-10 w-10" />
                <span className="text-sm">Camera preview will appear here</span>
              </div>
            )}
          </div>
          {mediaError && (
            <p
              role="alert"
              className="border-t border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700"
            >
              {mediaError}
            </p>
          )}
        </section>
      </div>

      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={handleStartInterview}
          disabled={status !== "Not Started" || isStarting}
          className="btn-primary"
        >
          <Play className="h-4 w-4" /> Start Interview
        </button>
        <button
          type="button"
          onClick={handleStartAnswer}
          disabled={
            !cameraReady ||
            !micReady ||
            isSpeaking ||
            isStarting ||
            isClosing ||
            isFinalizing ||
            isRecording ||
            isPreparingNextQuestion ||
            Boolean(recordedAnswer) ||
            status === "Answering" ||
            status === "Completed"
          }
          className="btn-secondary"
        >
          <Mic className="h-4 w-4" /> Start Answer
        </button>
        <button
          type="button"
          onClick={handleStopAnswer}
          disabled={!isRecording}
          className="btn-secondary"
        >
          <Square className="h-4 w-4" /> Stop Answer
        </button>
        {isRecording && (
          <span className="inline-flex items-center gap-2 text-sm font-medium text-red-600">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />{" "}
            Recording...{" "}
            {String(Math.floor(recordingSeconds / 60)).padStart(2, "0")}:
            {String(recordingSeconds % 60).padStart(2, "0")}
          </span>
        )}
        {recordedAnswer && !isRecording && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-green-700">
            <span>
              Answer Recorded (
              {String(Math.floor(recordedAnswer.duration / 60)).padStart(
                2,
                "0",
              )}
              :{String(recordedAnswer.duration % 60).padStart(2, "0")})
            </span>
            <button
              type="button"
              onClick={handleRecordAgain}
              className="btn-secondary"
            >
              Record Again
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={handleNextQuestion}
          disabled={
            isPreparingNextQuestion ||
            isAnalyzing ||
            isClosing ||
            isFinalizing ||
            !canAdvance ||
            status === "Completed"
          }
          className="btn-secondary"
        >
          <CheckCircle2 className="h-4 w-4" />
          {phase === "INTRODUCTION" ? "Continue Interview" : "Next Question"}
        </button>
        {isPreparingNextQuestion && (
          <span className="text-sm text-primary-600">
            AI is preparing your next question...
          </span>
        )}
        {isClosing && (
          <span className="text-sm text-primary-600">
            AI is concluding the interview...
          </span>
        )}
        {adaptiveQuestionError && !isPreparingNextQuestion && (
          <span role="alert" className="text-sm text-amber-700">
            {adaptiveQuestionError}
          </span>
        )}
        <button
          type="button"
          onClick={handleEndInterview}
          disabled={status === "Completed" || isClosing || isFinalizing}
          className="btn-danger sm:ml-auto"
        >
          <VideoOff className="h-4 w-4" /> End Interview
        </button>
        <span className="w-full text-xs text-gray-400 sm:ml-1 sm:w-auto">
          {recordedAnswers.length} answer
          {recordedAnswers.length === 1 ? "" : "s"} held in memory
        </span>
      </div>

      {(finalAnalysis || finalAnalysisError || isFinalizing) && (
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold text-gray-800">
            Final Interview Analysis
          </h2>
          {isFinalizing && (
            <p className="inline-flex items-center gap-2 text-sm text-primary-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing all{" "}
              {answers.length} answers...
            </p>
          )}
          {finalAnalysisError && (
            <p role="alert" className="text-sm text-red-700">
              {finalAnalysisError}
            </p>
          )}
          {finalAnalysis && (
            <>
              <div className="grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                <span>Relevance: {finalAnalysis.relevanceScore}%</span>
                <span>Technical: {finalAnalysis.technicalScore}%</span>
                <span>Communication: {finalAnalysis.communicationScore}%</span>
                <span>Clarity: {finalAnalysis.clarityScore}%</span>
              </div>
              <div className="grid gap-4 text-sm md:grid-cols-2">
                <div>
                  <h3 className="font-medium text-gray-800">Strengths</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-600">
                    {finalAnalysis.strengths.map((item, index) => (
                      <li key={`${item}-${index}`}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium text-gray-800">
                    Areas to Improve
                  </h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-600">
                    {finalAnalysis.weaknesses.map((item, index) => (
                      <li key={`${item}-${index}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div>
                <h3 className="font-medium text-gray-800">Overall Feedback</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">
                  {finalAnalysis.feedback}
                </p>
              </div>
            </>
          )}
        </section>
      )}

      {(recordedAnswer || answerTranscript || isAnalyzing || analysisError) && (
        <section className="card space-y-5 p-5">
          <div>
            <h2 className="font-semibold text-gray-800">Answer Transcript</h2>
            {answerTranscript ? (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                {answerTranscript}
              </p>
            ) : (
              <p className="mt-2 text-sm text-gray-500">
                {transcriptionError || "Waiting for the answer transcript..."}
              </p>
            )}
          </div>

          {transcriptionError && (
            <p role="alert" className="text-sm text-amber-700">
              {transcriptionError}
            </p>
          )}
          {phase !== "INTRODUCTION" &&
            recordedAnswer &&
            !answerTranscript.trim() && (
              <p role="alert" className="text-sm text-amber-700">
                A transcript is required to evaluate this answer. Record the
                answer again after enabling speech recognition.
              </p>
            )}

          {isAnalyzing && (
            <p className="inline-flex items-center gap-2 text-sm text-primary-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing answer...
            </p>
          )}

          {analysisError && (
            <p role="alert" className="text-sm text-red-700">
              {analysisError}
            </p>
          )}

          {answerAnalysis && (
            <div className="space-y-4 border-t border-gray-100 pt-4">
              <h2 className="font-semibold text-gray-800">
                AI Answer Analysis
              </h2>
              <div className="grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                <span>Relevance: {answerAnalysis.relevanceScore}%</span>
                <span>Technical: {answerAnalysis.technicalScore}%</span>
                <span>Communication: {answerAnalysis.communicationScore}%</span>
                <span>Clarity: {answerAnalysis.clarityScore}%</span>
              </div>
              <div className="grid gap-4 text-sm md:grid-cols-2">
                <div>
                  <h3 className="font-medium text-gray-800">Strengths</h3>
                  {answerAnalysis.strengths.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-600">
                      {answerAnalysis.strengths.map((item, index) => (
                        <li key={`${item}-${index}`}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-gray-500">None provided.</p>
                  )}
                </div>
                <div>
                  <h3 className="font-medium text-gray-800">
                    Areas to Improve
                  </h3>
                  {answerAnalysis.weaknesses.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-600">
                      {answerAnalysis.weaknesses.map((item, index) => (
                        <li key={`${item}-${index}`}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-gray-500">None provided.</p>
                  )}
                </div>
              </div>
              <div>
                <h3 className="font-medium text-gray-800">Feedback</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">
                  {answerAnalysis.feedback}
                </p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
