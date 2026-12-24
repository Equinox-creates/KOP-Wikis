import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FeedbackCategory } from './contentFilter';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const BOOTSTRAPPED_ADMIN_EMAIL = 'dasguptap378@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export interface FeedbackRecord {
  id: string;
  category: FeedbackCategory;
  message: string;
  formatted: string;
  attachmentNames?: string[];
  status: FeedbackStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function generateDocId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `fb_${rand}`.slice(0, 64);
}

export async function submitFeedbackToFirestore(input: {
  category: FeedbackCategory;
  message: string;
  formatted: string;
  attachmentNames?: string[];
}): Promise<string> {
  const docId = generateDocId();
  const path = `feedback/${docId}`;
  const cleanMessage = input.message.trim().slice(0, 2000);
  const cleanFormatted = `**[${input.category}]**\n* ${cleanMessage}`.slice(0, 2050);
  const payload: Record<string, unknown> = {
    category: input.category,
    message: cleanMessage,
    formatted: cleanFormatted,
    status: 'new',
    createdAt: serverTimestamp(),
  };

  if (input.attachmentNames && input.attachmentNames.length > 0) {
    payload['attachmentNames'] = input.attachmentNames
      .slice(0, 3)
      .map((name) => name.trim().slice(0, 200))
      .filter(Boolean);
  }

  try {
    await setDoc(doc(db, 'feedback', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export async function signOutAdmin() {
  return signOut(auth);
}

export async function listFeedbackSubmissions(maxCount = 50): Promise<FeedbackRecord[]> {
  const path = 'feedback';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(Math.min(Math.max(maxCount, 1), 100)),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data() as Omit<FeedbackRecord, 'id'>;
      return {
        id: snap.id,
        category: data.category,
        message: data.message,
        formatted: data.formatted,
        attachmentNames: data.attachmentNames,
        status: data.status,
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateFeedbackStatus(
  id: string,
  status: FeedbackStatus,
): Promise<void> {
  const path = `feedback/${id}`;
  try {
    await updateDoc(doc(db, 'feedback', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFeedbackSubmission(id: string): Promise<void> {
  const path = `feedback/${id}`;
  try {
    await deleteDoc(doc(db, 'feedback', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
