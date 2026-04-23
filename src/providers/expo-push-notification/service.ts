import {
  Logger,
  NotificationTypes,
} from "@medusajs/framework/types"
import { AbstractNotificationProviderService } from "@medusajs/framework/utils"

type InjectedDependencies = {
  logger: Logger
}

type ExpoPushMessage = {
  to: string
  title?: string
  body?: string
  data?: Record<string, unknown>
  sound?: "default" | null
}

type ExpoPushTicket = {
  status: "ok" | "error"
  id?: string
  message?: string
  details?: { error?: string }
}

type ExpoPushResponse = {
  data: ExpoPushTicket[]
}

class ExpoPushNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "expo-push"

  protected logger_: Logger

  constructor({ logger }: InjectedDependencies) {
    super()
    this.logger_ = logger
  }

  static validateOptions() {
    // No required options — Expo Push API is public
  }

  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    const { to, data } = notification

    if (!to) {
      this.logger_.warn("[expo-push] Missing `to` field — skipping notification")
      return {}
    }

    const title = (data as Record<string, unknown> | undefined)?.title as string | undefined
    const body = (data as Record<string, unknown> | undefined)?.body as string | undefined

    if (!title && !body) {
      this.logger_.warn("[expo-push] Both `data.title` and `data.body` are missing — notification will be empty")
    }

    const message: ExpoPushMessage = {
      to,
      sound: "default",
      ...(title !== undefined && { title }),
      ...(body !== undefined && { body }),
      ...(data !== undefined && { data: data as Record<string, unknown> }),
    }

    try {
      const response = await fetch("https://exp.host/--/exponent-push-api/v2/push/send", {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify([message]),
      })

      if (!response.ok) {
        this.logger_.warn(
          `[expo-push] HTTP ${response.status} from Expo Push API — notification may not have been delivered`
        )
        return {}
      }

      const result = (await response.json()) as ExpoPushResponse

      const ticket = result?.data?.[0]
      if (ticket?.status === "error") {
        this.logger_.warn(
          `[expo-push] Expo Push API returned error for token "${to}": ${ticket.message} (${ticket.details?.error})`
        )
      }
    } catch (err) {
      this.logger_.warn(
        `[expo-push] Failed to send push notification to "${to}": ${(err as Error).message}`
      )
    }

    return {}
  }
}

export default ExpoPushNotificationProviderService
