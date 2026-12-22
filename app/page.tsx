import { tonightTiesPreview } from '../lib/tonight-preview';
import OurShow from '../components/our-show';

export default function Home() {
  return <OurShow allowTies={tonightTiesPreview()} />;
}
