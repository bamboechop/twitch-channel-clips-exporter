<template>
  <section>
    <p>
      Channel Clips Exporter is an independent tool for Twitch broadcasters. Twitch does not operate
      or endorse it. You choose which clips from your channel to save.
    </p>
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
      which receives the site hostname and may use cookies or storage. Twitch and its delivery
      services receive network details such as your IP address. See the
      <a
        href="https://legal.twitch.com/en/legal/privacy-notice/"
        target="_blank"
        rel="noopener noreferrer"
        >Twitch Privacy Notice</a
      >.
    </p>
    <h3>Your files</h3>
    <p>
      The browser fetches individual MP4s using temporary links. You can grant read and write access
      to a folder for direct saves and automatic checks. For manual checks, you choose a file or
      folder. Folder selection may include subfolders. The app reads names, sizes and file contents
      as needed to compare digital fingerprints locally. Nothing from your folder is uploaded.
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
    <h3>Site hosting</h3>
    <p>
      The app has no analytics or server-side account storage. The web host receives page requests,
      including the sign-in callback, and network information such as your IP address. Host logging
      and retention depend on the operator’s configuration.
    </p>
  </section>
</template>
