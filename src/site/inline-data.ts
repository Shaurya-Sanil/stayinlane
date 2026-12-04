// The read-only site carries the team's data inside its index.html, as
// <script type="application/json" id="stayinlane-snapshot">. The exporter
// (Node) writes it and the page (browser) reads it, so this file has no
// imports: nothing from Node can reach the page through it.

export const SNAPSHOT_ELEMENT_ID = 'stayinlane-snapshot';
