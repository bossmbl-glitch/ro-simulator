import history from '../public/data/balance.json' with {type:'json'};

export const latestAnnouncement=history.releases[0].version;
export const latestBalance=history.releases.find(entry=>
  entry.families?.length||entry.changes.length||entry.balancePending
).version;
