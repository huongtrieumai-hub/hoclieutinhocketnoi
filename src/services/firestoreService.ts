import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, FirestoreErrorInfo } from '../firebase';
import {
  Lesson,
  Topic,
  StudentScoreRecord,
  UserProgress,
  StudySessionRecord,
  SchoolClass,
  UserAccount,
  BannerConfig,
  GradeLevel,
} from '../types';
import { INITIAL_LESSONS, INITIAL_TOPICS } from '../data/mockData';
import { INITIAL_STUDY_SESSIONS } from '../data/mockStudySessions';
import { formatSentenceBreaks } from '../utils/textFormatter';

export const DEFAULT_CLASSES: SchoolClass[] = [
  { id: 'class_3a', name: '3A', grade: 3, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_3b', name: '3B', grade: 3, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_3c', name: '3C', grade: 3, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_4a', name: '4A', grade: 4, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_4b', name: '4B', grade: 4, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_4c', name: '4C', grade: 4, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_5a', name: '5A', grade: 5, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_5b', name: '5B', grade: 5, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
  { id: 'class_5c', name: '5C', grade: 5, teacherName: 'Cô Triệu Mai Hường', createdAt: '2026-09-01' },
];

const COLLECTIONS = {
  LESSONS: 'lessons',
  TOPICS: 'topics',
  STUDY_SESSIONS: 'studySessions',
  SCORES: 'scores',
  PROGRESS: 'userProgress',
  USERS: 'users',
  CLASSES: 'classes',
  SETTINGS: 'settings',
};

/**
 * Structured non-throwing error logger for real-time onSnapshot listeners
 * so a transient network or permission issue never kills React rendering.
 */
function logFirestoreListenerError(error: unknown, operationType: OperationType, path: string | null): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Listener Error: ', JSON.stringify(errInfo));
}

/**
 * Recursively remove undefined fields so Firestore setDoc never throws
 * "Unsupported field value: undefined" error.
 */
export function removeUndefinedFields<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return null as unknown as T;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => removeUndefinedFields(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (value !== undefined) {
        cleaned[key] = removeUndefinedFields(value);
      }
    }
    return cleaned as T;
  }
  return obj;
}

/**
 * Normalize a Lesson document coming from Firestore so all nested sections,
 * numeric grades/orders, sentence breaks, and defaults are guaranteed safe.
 */
export function normalizeLesson(raw: Partial<Lesson> & { id?: string }, docId?: string): Lesson {
  const id = raw.id || docId || `lesson_${Date.now()}`;
  const rawGrade = Number(raw.grade);
  const grade: GradeLevel = rawGrade === 4 ? 4 : rawGrade === 5 ? 5 : 3;
  const order = Number.isFinite(Number(raw.order)) ? Number(raw.order) : 1;

  const knowledgeCards = Array.isArray(raw.section2Knowledge?.cards)
    ? raw.section2Knowledge!.cards.map((c) => ({
        ...c,
        summary: formatSentenceBreaks(c.summary || c.details || ''),
        details: formatSentenceBreaks(c.details || c.summary || ''),
      }))
    : [];

  const externalGames = Array.isArray(raw.externalGames)
    ? raw.externalGames.map((g) => ({
        ...g,
        instructions: g.instructions?.toLowerCase().includes('nối hình ảnh với đáp án đúng')
          ? ''
          : g.instructions,
      }))
    : [];

  return {
    id,
    grade,
    topicId: raw.topicId || `top-${grade}-a`,
    title: raw.title || 'Bài học Tin học',
    order,
    period: raw.period,
    description: raw.description || '',
    objectives: Array.isArray(raw.objectives) ? raw.objectives : [],
    coverImage: raw.coverImage,
    isDemo: raw.isDemo,
    isPublished: raw.isPublished !== false,
    status: raw.status || (raw.isPublished === false ? 'draft' : 'published'),
    requiredWatchSeconds: Number(raw.requiredWatchSeconds) || 180,
    materials: Array.isArray(raw.materials) ? raw.materials : [],
    mindMapImages: Array.isArray(raw.mindMapImages) ? raw.mindMapImages : [],
    interactiveSimulations: Array.isArray(raw.interactiveSimulations) ? raw.interactiveSimulations : [],
    externalGames,
    section1WarmUp: raw.section1WarmUp || {
      storyOrQuestion: '',
      mediaType: 'image',
    },
    section2Knowledge: {
      cards: knowledgeCards,
    },
    section3MindMap: raw.section3MindMap || {
      rootTitle: raw.title || 'Sơ đồ tư duy',
      branches: [],
    },
    section4Simulation: {
      simulations: Array.isArray(raw.section4Simulation?.simulations)
        ? raw.section4Simulation!.simulations
        : [],
    },
    section5Games: {
      gameType: raw.section5Games?.gameType || 'quiz',
      questions: Array.isArray(raw.section5Games?.questions)
        ? raw.section5Games!.questions
        : [],
    },
    section6AIConfig: {
      enabled: raw.section6AIConfig?.enabled ?? true,
      difficulty: raw.section6AIConfig?.difficulty || 'medium',
      keyTakeaways: Array.isArray(raw.section6AIConfig?.keyTakeaways)
        ? raw.section6AIConfig!.keyTakeaways
        : [],
      starterPrompts: Array.isArray(raw.section6AIConfig?.starterPrompts)
        ? raw.section6AIConfig!.starterPrompts
        : [],
      sampleDialogues: Array.isArray(raw.section6AIConfig?.sampleDialogues)
        ? raw.section6AIConfig!.sampleDialogues
        : [],
    },
  };
}

export const FirestoreService = {
  // Check if database is empty and seed initial curriculum data (Admin only)
  async seedInitialDataIfNeeded(): Promise<void> {
    if (!auth.currentUser) return;
    try {
      const lessonsSnap = await getDocs(query(collection(db, COLLECTIONS.LESSONS), limit(1)));
      if (lessonsSnap.empty) {
        console.log('[Firestore] Empty lessons collection detected. Seeding initial curriculum data...');

        for (const topic of INITIAL_TOPICS) {
          await setDoc(doc(db, COLLECTIONS.TOPICS, topic.id), removeUndefinedFields(topic));
        }

        for (const lesson of INITIAL_LESSONS) {
          await setDoc(doc(db, COLLECTIONS.LESSONS, lesson.id), removeUndefinedFields(lesson));
        }

        for (const session of INITIAL_STUDY_SESSIONS.slice(0, 10)) {
          await setDoc(doc(db, COLLECTIONS.STUDY_SESSIONS, session.id), removeUndefinedFields(session));
        }

        for (const cls of DEFAULT_CLASSES) {
          await setDoc(doc(db, COLLECTIONS.CLASSES, cls.id), removeUndefinedFields(cls));
        }

        console.log('[Firestore] Successfully seeded initial curriculum, topics, and classes.');
      }
    } catch (e) {
      // Non-admin users will safely skip seeding without surfacing errors
      console.warn('[Firestore] Seed check skipped:', (e as Error)?.message || e);
    }
  },

  // Sync a batch of lessons & topics directly to Firestore (Admin/Teacher action)
  async syncLessonsToCloud(
    lessons: Lesson[],
    topics?: Topic[]
  ): Promise<{ syncedLessons: number; syncedTopics: number }> {
    let syncedLessons = 0;
    let syncedTopics = 0;

    if (topics && topics.length > 0) {
      for (const topic of topics) {
        const sanitizedTopic = removeUndefinedFields({
          ...topic,
          grade: (Number(topic.grade) || 3) as GradeLevel,
        });
        await setDoc(doc(db, COLLECTIONS.TOPICS, topic.id), sanitizedTopic, { merge: true });
        syncedTopics++;
      }
    }

    for (const lesson of lessons) {
      const normalized = normalizeLesson(lesson, lesson.id);
      const sanitizedLesson = removeUndefinedFields(normalized);
      await setDoc(doc(db, COLLECTIONS.LESSONS, normalized.id), sanitizedLesson, { merge: true });
      syncedLessons++;
    }

    return { syncedLessons, syncedTopics };
  },

  // --- LESSONS ---
  async getLessons(): Promise<Lesson[]> {
    const path = COLLECTIONS.LESSONS;
    try {
      const snap = await getDocs(query(collection(db, path), limit(500)));
      if (snap.empty) {
        return [];
      }
      return snap.docs.map((d) => normalizeLesson(d.data() as Partial<Lesson>, d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  subscribeLessons(onUpdate: (lessons: Lesson[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.LESSONS;
    const q = query(collection(db, path), limit(500));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => normalizeLesson(d.data() as Partial<Lesson>, d.id));
        onUpdate(list);
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  async saveLesson(lesson: Lesson): Promise<void> {
    const path = `${COLLECTIONS.LESSONS}/${lesson.id}`;
    try {
      const normalized = normalizeLesson(lesson, lesson.id);
      const sanitized = removeUndefinedFields(normalized);
      await setDoc(doc(db, COLLECTIONS.LESSONS, normalized.id), sanitized);
      console.log('[Firestore] Lesson saved and synced successfully:', normalized.id, normalized.title);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteLesson(lessonId: string): Promise<void> {
    const path = `${COLLECTIONS.LESSONS}/${lessonId}`;
    try {
      await deleteDoc(doc(db, COLLECTIONS.LESSONS, lessonId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- TOPICS ---
  async standardizeAndSyncTopics(): Promise<void> {
    const path = COLLECTIONS.TOPICS;
    try {
      for (const topic of INITIAL_TOPICS) {
        await setDoc(doc(db, COLLECTIONS.TOPICS, topic.id), removeUndefinedFields(topic));
      }
      console.log('[Firestore] Standardized and synced all 18 topics to Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getTopics(): Promise<Topic[]> {
    const path = COLLECTIONS.TOPICS;
    try {
      const snap = await getDocs(query(collection(db, path), limit(200)));
      if (snap.empty) {
        return INITIAL_TOPICS;
      }
      return snap.docs.map((d) => {
        const t = d.data() as Topic;
        return { ...t, id: t.id || d.id, grade: (Number(t.grade) || 3) as GradeLevel };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  subscribeTopics(onUpdate: (topics: Topic[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.TOPICS;
    const q = query(collection(db, path), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => {
          const t = d.data() as Topic;
          return { ...t, id: t.id || d.id, grade: (Number(t.grade) || 3) as GradeLevel };
        });

        // Pure in-memory normalization (never writes inside onSnapshot!)
        const mergedMap = new Map<string, Topic>();
        INITIAL_TOPICS.forEach((init) => mergedMap.set(init.id, { ...init }));

        list.forEach((t) => {
          const init = mergedMap.get(t.id);
          let cleanName = t.name || init?.name || 'Chủ đề';

          if (
            /Chủ đề [A-F]/i.test(cleanName) ||
            (cleanName.includes('tìm kiếm thông tin') && !cleanName.includes('và trao đổi'))
          ) {
            if (init) {
              cleanName = init.name;
            }
          }

          if (init) {
            mergedMap.set(t.id, { ...init, ...t, name: cleanName });
          } else {
            mergedMap.set(t.id, { ...t, name: cleanName });
          }
        });

        onUpdate(Array.from(mergedMap.values()));
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  async saveTopic(topic: Topic): Promise<void> {
    const path = `${COLLECTIONS.TOPICS}/${topic.id}`;
    try {
      const sanitized = removeUndefinedFields({
        ...topic,
        grade: (Number(topic.grade) || 3) as GradeLevel,
      });
      await setDoc(doc(db, COLLECTIONS.TOPICS, topic.id), sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // --- STUDY SESSIONS ---
  async saveStudySession(session: StudySessionRecord): Promise<void> {
    const path = `${COLLECTIONS.STUDY_SESSIONS}/${session.id}`;
    try {
      const sanitized = removeUndefinedFields(session);
      await setDoc(doc(db, COLLECTIONS.STUDY_SESSIONS, session.id), sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeStudySessions(onUpdate: (sessions: StudySessionRecord[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.STUDY_SESSIONS;
    const q = query(collection(db, path), limit(500));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as StudySessionRecord);
        onUpdate(list);
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  // --- QUIZ SCORES ---
  async saveScore(record: StudentScoreRecord): Promise<void> {
    const path = `${COLLECTIONS.SCORES}/${record.id}`;
    try {
      await setDoc(doc(db, COLLECTIONS.SCORES, record.id), removeUndefinedFields(record));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeScores(onUpdate: (scores: StudentScoreRecord[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.SCORES;
    const q = query(collection(db, path), limit(500));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as StudentScoreRecord);
        onUpdate(list);
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  // --- PROGRESS ---
  async getUserProgress(userId: string): Promise<UserProgress | null> {
    const path = `${COLLECTIONS.PROGRESS}/${userId}`;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.PROGRESS, userId));
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProgress>;
        return {
          completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
          quizScores: data.quizScores || {},
          starsEarned: Number(data.starsEarned) || 0,
        };
      }
      return null;
    } catch (error) {
      logFirestoreListenerError(error, OperationType.GET, path);
      return null;
    }
  },

  subscribeUserProgress(
    userId: string,
    onUpdate: (progress: UserProgress) => void,
    onError?: (err: Error) => void
  ): () => void {
    const path = `${COLLECTIONS.PROGRESS}/${userId}`;
    return onSnapshot(
      doc(db, COLLECTIONS.PROGRESS, userId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserProgress>;
          onUpdate({
            completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
            quizScores: data.quizScores || {},
            starsEarned: Number(data.starsEarned) || 0,
          });
        }
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.GET, path);
        if (onError) onError(error as Error);
      }
    );
  },

  async saveUserProgress(userId: string, progress: UserProgress): Promise<void> {
    const path = `${COLLECTIONS.PROGRESS}/${userId}`;
    try {
      await setDoc(doc(db, COLLECTIONS.PROGRESS, userId), removeUndefinedFields(progress));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // --- CLASSES ---
  async getClasses(): Promise<SchoolClass[]> {
    const path = COLLECTIONS.CLASSES;
    try {
      const snap = await getDocs(query(collection(db, path), limit(200)));
      if (snap.empty) {
        return DEFAULT_CLASSES;
      }
      return snap.docs.map((d) => d.data() as SchoolClass);
    } catch (error) {
      logFirestoreListenerError(error, OperationType.LIST, path);
      return DEFAULT_CLASSES;
    }
  },

  subscribeClasses(onUpdate: (classes: SchoolClass[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.CLASSES;
    const q = query(collection(db, path), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SchoolClass);
        onUpdate(list.length > 0 ? list : DEFAULT_CLASSES);
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  async saveClass(schoolClass: SchoolClass): Promise<void> {
    const path = `${COLLECTIONS.CLASSES}/${schoolClass.id}`;
    try {
      await setDoc(doc(db, COLLECTIONS.CLASSES, schoolClass.id), removeUndefinedFields(schoolClass));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteClass(classId: string): Promise<void> {
    const path = `${COLLECTIONS.CLASSES}/${classId}`;
    try {
      await deleteDoc(doc(db, COLLECTIONS.CLASSES, classId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- USERS MANAGEMENT ---
  async getUsers(): Promise<UserAccount[]> {
    const path = COLLECTIONS.USERS;
    try {
      const snap = await getDocs(query(collection(db, path), limit(500)));
      return snap.docs.map((d) => d.data() as UserAccount);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  subscribeUsers(onUpdate: (users: UserAccount[]) => void, onError?: (err: Error) => void): () => void {
    const path = COLLECTIONS.USERS;
    const q = query(collection(db, path), limit(500));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserAccount);
        onUpdate(list);
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
        if (onError) onError(error as Error);
      }
    );
  },

  async saveUser(user: UserAccount): Promise<void> {
    const path = `${COLLECTIONS.USERS}/${user.id}`;
    try {
      await setDoc(doc(db, COLLECTIONS.USERS, user.id), removeUndefinedFields(user), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteUser(userId: string): Promise<void> {
    const path = `${COLLECTIONS.USERS}/${userId}`;
    try {
      await deleteDoc(doc(db, COLLECTIONS.USERS, userId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- BANNER CONFIGURATION ---
  async getBannerConfig(): Promise<BannerConfig | null> {
    const path = `${COLLECTIONS.SETTINGS}/bannerConfig`;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.SETTINGS, 'bannerConfig'));
      if (snap.exists()) {
        return snap.data() as BannerConfig;
      }
      return null;
    } catch (error) {
      logFirestoreListenerError(error, OperationType.GET, path);
      return null;
    }
  },

  async saveBannerConfig(config: BannerConfig): Promise<void> {
    const path = `${COLLECTIONS.SETTINGS}/bannerConfig`;
    try {
      await setDoc(doc(db, COLLECTIONS.SETTINGS, 'bannerConfig'), removeUndefinedFields(config));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeBannerConfig(onUpdate: (config: BannerConfig) => void, onError?: (err: Error) => void): () => void {
    const path = `${COLLECTIONS.SETTINGS}/bannerConfig`;
    return onSnapshot(
      doc(db, COLLECTIONS.SETTINGS, 'bannerConfig'),
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as BannerConfig);
        }
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.GET, path);
        if (onError) onError(error as Error);
      }
    );
  },
};
