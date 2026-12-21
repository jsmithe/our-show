import { familyPreview } from '../lib/family-preview';
import OurShow from '../components/our-show';

export default function Home() {
  return <OurShow familyBrowse={familyPreview()} />;
}
