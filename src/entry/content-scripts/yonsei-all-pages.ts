import '../../main.css'

import { AUTO_LOGIN_ENABLED } from '../../core/constants'
import { setupRefreshingOverlay } from '../../core/login/setup-refreshing-overlay'
import { TabMessage } from '../../utils/tab-message'

if (AUTO_LOGIN_ENABLED) {
  const { handleShowRefreshingOverlayChange } = setupRefreshingOverlay({
    checkIsInLoginPage: () => {
      const loginEntryButton = document.querySelector('div.login_btn')
      const loginForm = document.getElementById('ssoLoginForm')

      return Boolean(loginEntryButton || loginForm)
    },
  })

  chrome.runtime.onMessage.addListener((message: TabMessage) => {
    switch (message.type) {
      case 'refreshing-overlay':
        handleShowRefreshingOverlayChange(message.show)
        break
    }
  })
}
