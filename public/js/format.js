const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export const formatRecord = ({ wins, losses }) => `${plural(wins, 'win', 'wins')}, ${plural(losses, 'loss', 'losses')}`;
