import '../../main.css'

import { AUTO_LOGIN_ENABLED } from '../../core/constants'
import { setupRefreshingOverlay } from '../../core/login/setup-refreshing-overlay'
import { TabMessage } from '../../utils/tab-message'

if (AUTO_LOGIN_ENABLED) {
  const { handleShowRefreshingOverlayChange } = setupRefreshingOverlay({
    checkIsInLoginPage: () => {
      const loginEntryButton = document.querySelector('a.btn.btn-sso')
      const loginForm = document.getElementById('ssoLoginForm')

      return Boolean(loginEntryButton || loginForm)
    },
  })

  chrome.runtime.onMessage.addListener((message: TabMessage) => {
    switch (message.type) {
      case 'refreshing-overlay':
        handleShowRefreshingOverlayChange(message.show)
        break
      case 'update-learnus-sesskey':
        updateSesskey(message.sesskey)
        break
    }
  })
}

function updateSesskey(sesskey: string) {
  const sesskeyElements = document.getElementsByName('sesskey')
  for (const sesskeyElement of sesskeyElements) {
    if (sesskeyElement instanceof HTMLInputElement) {
      sesskeyElement.value = sesskey
    }
  }

  localStorage.setItem('sesskey', sesskey)

  const scriptElement = document.createElement('script')
  scriptElement.setAttribute('type', 'text/javascript')
  scriptElement.setAttribute(
    'src',
    chrome.runtime.getURL('/update-learnus-sesskey-script.js')
  )

  document.body.appendChild(scriptElement)
}
