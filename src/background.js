importScripts('core/rates.js');

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('ui/settings.html?welcome') });
  }
  Affordable.refreshRates();
});
chrome.runtime.onStartup.addListener(() => Affordable.refreshRates());

// Document styles don't cross a shadow boundary. Keep the stylesheet private
// to the extension rather than exposing it as a web-accessible resource.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message !== 'badgeCSS') return;
  fetch(chrome.runtime.getURL('content.css')).then(response => response.text()).then(respond);
  return true;
});
