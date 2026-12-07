import { useTheme } from '@shared/context/ThemeContext';
import { KHMER_EMBLEMS } from '@shared/constants/themes';

export default function NagaHeroEmblem({ emblemOverride }) {
  const { nagaEmblem } = useTheme();
  const activeId = emblemOverride || nagaEmblem;
  const chosen =
    KHMER_EMBLEMS.find((e) => e.id === activeId) || KHMER_EMBLEMS[0];

  return (
    <img
      src={chosen.src}
      alt=""
      className="naga-hero-emblem"
      draggable={false}
      aria-hidden="true"
    />
  );
}
