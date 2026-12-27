import {
  getIsRefreshSessionAlarmExists,
  recreateRefreshSessionAlarm,
  REFRESH_SESSION_ALARM_NAME,
} from '../core/alarm'
import {
  AUTO_LOGIN_ENABLED,
  INFRA_URL_PATTERN,
  LEARNUS_URL_PATTERN,
  PORTAL_URL_PATTERN,
} from '../core/constants'
import { removeLoginData } from '../core/login/login-data-repository'
import {
  getShowRefreshingOverlay,
  IS_SESSION_REFRESHING_KEY,
  LAST_SESSION_REFRESHED_TIME_KEY,
  removeLastSessionRefreshedTime,
} from '../core/login/login-status-repository'
import {
  cancelRefreshingSession,
  refreshSession,
} from '../core/login/refresh-session'
import { startListeningNetworkStatus } from '../core/network-status'
import {
  COURSES_DATA_KEY,
  COURSES_DATA_LAST_UPDATED_KEY,
  HIDDEN_TASK_IDS_KEY,
  IS_TASKS_ENABLED_KEY,
  IS_TASKS_REFRESHING_KEY,
} from '../core/tasks/tasks-repository'
import { migrateLocalStorageKey } from '../utils/migrate-storage-key'
import { sendMessageToTabs, TabMessage } from '../utils/tab-message'

chrome.runtime.onInstalled.addListener(async (details) => {
  if (!AUTO_LOGIN_ENABLED) {
    await Promise.all([
      removeLoginData(),
      chrome.alarms.clear(REFRESH_SESSION_ALARM_NAME),
    ])
    return
  }

  if (details.reason === chrome.runtime.OnInstalledReason.UPDATE) {
    await migrateLocalStorageKey(
      'lastRefreshedTime',
      'lastSessionRefreshedTime'
    )
    await migrateLocalStorageKey('isRefreshing', 'isSessionRefreshing')
  }

  const isAlarmExists = await getIsRefreshSessionAlarmExists()
  if (!isAlarmExists) {
    await recreateRefreshSessionAlarm()
  }
})

if (AUTO_LOGIN_ENABLED) {
  chrome.alarms.onAlarm.addListener(async (alarm) => {
    switch (alarm.name) {
      case REFRESH_SESSION_ALARM_NAME:
        await refreshSession()
        break
    }
  })

  chrome.windows.onCreated.addListener(
    async () => {
      const allWindows = await chrome.windows.getAll({
        windowTypes: ['normal'],
      })
      const isFirstWindow =
        allWindows.filter((window) => !window.incognito).length <= 1

      if (isFirstWindow) {
        await removeLastSessionRefreshedTime()
        await refreshSession()
      }

      startListeningNetworkStatus()
    },
    { windowTypes: ['normal'] }
  )

  chrome.storage.onChanged.addListener(async (changes) => {
    if (
      LAST_SESSION_REFRESHED_TIME_KEY in changes ||
      IS_SESSION_REFRESHING_KEY in changes
    ) {
      const tabs = await chrome.tabs.query({
        url: [LEARNUS_URL_PATTERN, PORTAL_URL_PATTERN, INFRA_URL_PATTERN],
      })

      const showRefreshingOverlay = await getShowRefreshingOverlay()

      const tabIds = tabs.map((tab) => tab.id).filter((id) => id !== undefined)
      await sendMessageToTabs(tabIds, {
        type: 'refreshing-overlay',
        show: showRefreshingOverlay,
      })
    }
  })

  chrome.runtime.onMessage.addListener(async (message: TabMessage) => {
    switch (message.type) {
      case 'recreate-refresh-session-alarm':
        await recreateRefreshSessionAlarm()
        break
      case 'cancel-refreshing-session':
        await cancelRefreshingSession()
        break
    }
  })
} else {
  chrome.runtime.onStartup.addListener(removeLoginData)
}

chrome.storage.onChanged.addListener(async (changes) => {
  if (IS_TASKS_ENABLED_KEY in changes) {
    const tabs = await chrome.tabs.query({ url: LEARNUS_URL_PATTERN })
    const tabIds = tabs.map((tab) => tab.id).filter((id) => id !== undefined)

    await sendMessageToTabs(tabIds, {
      type: 'tasks-enabled-updated',
      isTasksEnabled: changes[IS_TASKS_ENABLED_KEY]?.newValue,
    })
  }

  if (IS_TASKS_REFRESHING_KEY in changes) {
    const tabs = await chrome.tabs.query({ url: LEARNUS_URL_PATTERN })
    const tabIds = tabs.map((tab) => tab.id).filter((id) => id !== undefined)

    await sendMessageToTabs(tabIds, {
      type: 'tasks-refreshing-updated',
      isRefreshing: changes[IS_TASKS_REFRESHING_KEY]?.newValue,
    })
  }

  if (COURSES_DATA_KEY in changes || COURSES_DATA_LAST_UPDATED_KEY in changes) {
    const tabs = await chrome.tabs.query({ url: LEARNUS_URL_PATTERN })
    const tabIds = tabs.map((tab) => tab.id).filter((id) => id !== undefined)

    await sendMessageToTabs(tabIds, {
      type: 'courses-data-updated',
      courses: changes[COURSES_DATA_KEY]?.newValue,
      lastUpdated: changes[COURSES_DATA_LAST_UPDATED_KEY]?.newValue,
    })
  }

  if (HIDDEN_TASK_IDS_KEY in changes) {
    const tabs = await chrome.tabs.query({ url: LEARNUS_URL_PATTERN })
    const tabIds = tabs.map((tab) => tab.id).filter((id) => id !== undefined)

    await sendMessageToTabs(tabIds, {
      type: 'hidden-task-ids-updated',
      hiddenTaskIds: changes[HIDDEN_TASK_IDS_KEY]?.newValue ?? [],
    })
  }
})
