<template>
  <section>
    <p>
      Andreas Höffernig runs Channel Clips Exporter as a private individual in Austria. Twitch does
      not operate or endorse this tool. See the
      <a href="https://bamboechop.at/imprint" target="_blank" rel="noopener noreferrer"
        >legal notice</a
      >
      or email <a href="mailto:info@bamboechop.at">info@bamboechop.at</a>.
    </p>
    <h3>Hosting and logs</h3>
    <p>
      Hetzner hosts this site in Germany. To deliver the app, the server receives your IP address,
      browser headers and requested URL. When Twitch sends you back, that URL can include a one-time
      code and sign-in state. The app removes those details from the address bar. Never share the
      return URL.
    </p>
    <p>
      We plan to disable access logs and discard site error logs. Other server diagnostics may
      record request details. Their scope and retention are still under review. There is no account
      database for this app.
    </p>
    <h3>Visitor statistics</h3>
    <p>
      On clips.bamboechop.at we use self-hosted Umami to count pageviews and estimate visitor
      numbers. Each visit to the start page sends the site ID, hostname and a fixed page path (/) to
      insights.bamboechop.at. We skip the return page from Twitch and omit the referring page, URL
      parameters and fragments.
    </p>
    <p>
      Umami receives your IP address and browser headers. It can use them to group visits, estimate
      location and record browser, device and operating system details along with the time. We use
      no analytics cookies or account identifiers. We send no clip or file details and do not track
      sign-ins, previews or downloads. Session replay and heatmaps are off for this app.
    </p>
    <p>We expect Umami records to be kept indefinitely. Backup retention is still unconfirmed.</p>
    <h3>What Twitch shares</h3>
    <p>
      You sign in on Twitch. Its channel:manage:clips permission covers downloads and creating clips
      from past broadcasts. This app never creates or edits clips.
    </p>
    <p>
      Your browser talks directly to Twitch. The app checks your account ID, login and permissions,
      then uses the channel creation date to find your clips. Twitch may return other public profile
      fields. Clip IDs, titles, creators, games, dates, languages, views, duration, featured status,
      thumbnails and links let you browse, filter and export.
    </p>
    <p>
      Thumbnails load from Twitch’s network. Opening a preview can load Twitch’s embedded player,
      which receives the clip ID and site hostname and may use cookies or storage. Twitch and its
      delivery services receive network details such as your IP address. See the
      <a
        href="https://legal.twitch.com/en/legal/privacy-notice/"
        target="_blank"
        rel="noopener noreferrer"
        >Twitch Privacy Notice</a
      >
      and
      <a
        href="https://legal.twitch.com/en/legal/cookie-policy/"
        target="_blank"
        rel="noopener noreferrer"
        >Cookie Notice</a
      >.
    </p>
    <h3>Your files</h3>
    <p>
      The browser fetches individual MP4s using temporary links. You can grant read and write access
      to a folder for direct saves and automatic checks. For manual checks, you choose a file or
      folder. Folder selection may include subfolders. The app reads names, sizes and file contents
      as needed to compare digital fingerprints locally. Nothing from your folder is uploaded.
    </p>
    <p>
      Only save or share content you have permission to use. Respect deletions and rights requests.
      You control downloaded copies. The operator cannot remove them from your device.
    </p>
    <h3>What stays in the browser</h3>
    <p>
      Only page size, sort order and export format are saved as preferences in localStorage until
      you clear this site’s data in browser settings. One sign-in uses sessionStorage for a random
      state, a PKCE verifier and a timestamp. These protect the redirect, expire after ten minutes
      and are removed when the app handles the response or you start over here.
    </p>
    <p>
      Tokens, account data, the library, selection, activity, queue, links, folder handles and file
      receipts stay in tab memory. Reloading, closing the tab, signing out or reaching the 24-hour
      session limit clears that session. Saved files remain until you delete them. The browser may
      finish downloads and keep its own history, cache and permissions.
    </p>
    <h3>Your choices</h3>
    <p>
      Sign-out ends this app session. To revoke access, disconnect the app under Other Connections
      in
      <a href="https://www.twitch.tv/settings/connections" target="_blank" rel="noopener noreferrer"
        >Twitch settings</a
      >. Manage folder permissions in your browser’s site settings.
    </p>
    <h3>Privacy requests</h3>
    <p>
      Email <a href="mailto:info@bamboechop.at">info@bamboechop.at</a> to ask about your data,
      request access, correction, deletion, restriction or a portable copy, or object to processing.
      These rights depend on your circumstances. You can withdraw any consent you gave and complain
      to a data protection authority, including the
      <a href="https://dsb.gv.at/" target="_blank" rel="noopener noreferrer"
        >Austrian Data Protection Authority</a
      >. Please leave out sign-in codes, tokens and download links.
    </p>
  </section>
</template>
