import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import type { AuthUser } from "@/types/users";
import {
  type AlertArea,
  type AlertHistoryEntry,
  type AlertStatus,
  type AlertUrgency,
  type IssueAlert,
} from "@/types/alerts";
import { API_URL, apiRequest, uploadImage } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";

type NewAlertInput = {
  title: string;
  description: string;
  area: AlertArea;
  urgency: AlertUrgency;
  location: string;
  building: string;
  photoUri?: string;
};

type AlertContextValue = {
  alerts: IssueAlert[];
  isLoading: boolean;
  error: string;
  refreshAlerts: () => Promise<void>;
  createAlert: (input: NewAlertInput, reporter: AuthUser) => Promise<IssueAlert | null>;
  acceptAlert: (id: string, manager: AuthUser) => Promise<void>;
  releaseAlert: (id: string, managerId: string) => Promise<void>;
  resolveAlert: (id: string, managerId: string, evidenceUri?: string) => Promise<void>;
  moderateAlert: (id: string, valid: boolean) => Promise<void>;
  reviewClosure: (id: string, approved: boolean) => Promise<void>;
  reassignAlert: (id: string, area: AlertArea) => Promise<void>;
  reassignPendingAlert: (id: string, area: AlertArea) => Promise<void>;
  withdrawAlert: (id: string) => Promise<void>;
};

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

type AlertRecord = Record<string, unknown>;

export function AlertProvider({ children }: PropsWithChildren) {
  const { user, isRestoring } = useAuth();
  const [alerts, setAlerts] = useState<IssueAlert[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const mapAlert = useCallback((item: AlertRecord): IssueAlert => {
    const createdAtValue = item.createdAt;
    return {
      id: String(item.id),
      title: String(item.title),
      description: String(item.description),
      reporterId: String(item.reporterId),
      reporterName: String(item.reporterName ?? "Reportante"),
      area: item.area as AlertArea,
      urgency: item.urgency as AlertUrgency,
      status: item.status as AlertStatus,
      moderationStatus: item.moderationStatus as IssueAlert["moderationStatus"],
      location: String(item.location),
      building: String(item.building),
      createdAt:
        typeof createdAtValue === "number"
          ? createdAtValue
          : new Date(String(createdAtValue)).getTime(),
      managerId: item.managerId ? String(item.managerId) : undefined,
      managerName: item.managerName ? String(item.managerName) : undefined,
      photoUri: item.photoUrl
        ? toMediaUrl(String(item.photoUrl))
        : undefined,
      evidenceUri: item.evidenceUrl
        ? toMediaUrl(String(item.evidenceUrl))
        : undefined,
      history: Array.isArray(item.history)
        ? (item.history as AlertHistoryEntry[])
        : [],
    };
  }, []);

  const refreshAlerts = useCallback(async () => {
    if (!user) {
      setAlerts([]);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ alerts: AlertRecord[] }>("/api/alerts");
      setAlerts(response.alerts.map(mapAlert));
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "No pudimos cargar las alertas.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [mapAlert, user]);

  useEffect(() => {
    if (!isRestoring) {
      queueMicrotask(() => {
        void refreshAlerts();
      });
    }
  }, [isRestoring, refreshAlerts]);

  const createAlert = useCallback(
    async (input: NewAlertInput, _reporter: AuthUser) => {
      try {
        const uploadedPhoto = input.photoUri
          ? await uploadImage(input.photoUri, "report")
          : undefined;
        const response = await apiRequest<{ alert: AlertRecord }>("/api/alerts", {
          method: "POST",
          body: {
            title: input.title,
            description: input.description,
            area: input.area,
            urgency: input.urgency,
            location: input.location,
            building: input.building,
            ...(uploadedPhoto ? { photoId: uploadedPhoto.id } : {}),
          },
        });
        const alert = mapAlert(response.alert);
        setAlerts((currentAlerts) => [alert, ...currentAlerts]);
        return alert;
      } catch (createError) {
        setError(
          createError instanceof Error
            ? createError.message
            : "No pudimos publicar la alerta.",
        );
        return null;
      }
    },
    [mapAlert],
  );

  const acceptAlert = useCallback(
    async (id: string, _manager: AuthUser) => {
      try {
        await apiRequest(`/api/alerts/${id}/accept`, { method: "POST" });
        await refreshAlerts();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "No pudimos aceptar la alerta.");
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const releaseAlert = useCallback(
    async (id: string, _managerId: string) => {
      try {
        await apiRequest(`/api/alerts/${id}/release`, { method: "POST" });
        await refreshAlerts();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "No pudimos liberar la alerta.");
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const reassignAlert = useCallback(
    async (id: string, area: AlertArea) => {
      try {
        await apiRequest(`/api/alerts/${id}/reassign`, {
          method: "POST",
          body: { area },
        });
        await refreshAlerts();
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No pudimos derivar la alerta.",
        );
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const reassignPendingAlert = useCallback(
    async (id: string, area: AlertArea) => {
      try {
        await apiRequest(`/api/alerts/${id}/reassign-pending`, {
          method: "POST",
          body: { area },
        });
        await refreshAlerts();
      } catch (actionError) {
        if (isConflictError(actionError)) {
          await refreshAlerts();
        }
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No pudimos corregir el área de la publicación.",
        );
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const resolveAlert = useCallback(
    async (id: string, _managerId: string, evidenceUri?: string) => {
      try {
        const uploadedEvidence = evidenceUri
          ? await uploadImage(evidenceUri, "evidence")
          : undefined;
        await apiRequest(`/api/alerts/${id}/resolve`, {
          method: "POST",
          body: uploadedEvidence ? { evidenceId: uploadedEvidence.id } : {},
        });
        await refreshAlerts();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "No pudimos resolver la alerta.");
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const withdrawAlert = useCallback(async (id: string) => {
    try {
      await apiRequest(`/api/alerts/${id}`, { method: "DELETE" });
      setAlerts((currentAlerts) => currentAlerts.filter((alert) => alert.id !== id));
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "No pudimos retirar la alerta.",
      );
      throw actionError;
    }
  }, []);

  const moderateAlert = useCallback(
    async (id: string, valid: boolean) => {
      try {
        await apiRequest(`/api/alerts/${id}/moderation`, {
          method: "POST",
          body: { valid },
        });
        await refreshAlerts();
      } catch (actionError) {
        if (isConflictError(actionError)) {
          await refreshAlerts();
        }
        setError(actionError instanceof Error ? actionError.message : "No pudimos moderar la alerta.");
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const reviewClosure = useCallback(
    async (id: string, approved: boolean) => {
      try {
        await apiRequest(`/api/alerts/${id}/review`, {
          method: "POST",
          body: { approved },
        });
        await refreshAlerts();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "No pudimos revisar el cierre.");
        throw actionError;
      }
    },
    [refreshAlerts],
  );

  const value = useMemo(
    () => ({
      alerts,
      isLoading,
      error,
      refreshAlerts,
      createAlert,
      acceptAlert,
      releaseAlert,
      reassignAlert,
      reassignPendingAlert,
      withdrawAlert,
      resolveAlert,
      moderateAlert,
      reviewClosure,
    }),
    [
      alerts,
      isLoading,
      error,
      refreshAlerts,
      createAlert,
      acceptAlert,
      releaseAlert,
      reassignAlert,
      reassignPendingAlert,
      withdrawAlert,
      resolveAlert,
      moderateAlert,
      reviewClosure,
    ],
  );

  return <AlertContext.Provider value={value}>{children}</AlertContext.Provider>;
}

export function useAlerts() {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlerts debe usarse dentro de AlertProvider.");
  }
  return context;
}

function isConflictError(error: unknown): error is Error & { status: number } {
  return (
    error instanceof Error &&
    "status" in error &&
    error.status === 409
  );
}

export function getAlertStatusLabel(status: AlertStatus) {
  const labels: Record<AlertStatus, string> = {
    new: "Pendiente",
    in_progress: "En atención",
    awaiting_review: "Resuelta",
    approved: "Aprobada",
    declined: "Declinada",
  };
  return labels[status];
}

function toMediaUrl(value: string) {
  return value.startsWith("/") ? `${API_URL}${value}` : value;
}
