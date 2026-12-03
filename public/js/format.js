const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export const formatWins = (count) => plural(count, 'win', 'wins');
export const formatLosses = (count) => plural(count, 'loss', 'losses');
export const formatRecord = ({ wins, losses }) => `${formatWins(wins)}, ${formatLosses(losses)}`;
