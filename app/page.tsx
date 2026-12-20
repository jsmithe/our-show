import { moreLikePreview } from '../lib/preview';
import OurShow from '../components/our-show';

export default function Home() {
  return <OurShow moreLike={moreLikePreview()} />;
}
