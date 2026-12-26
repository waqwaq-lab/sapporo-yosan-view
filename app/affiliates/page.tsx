import { pageMetadata } from '@/app/lib/page-metadata';
import AffiliatesView from './view';

export const metadata = pageMetadata('/affiliates');
export default function Page() { return <AffiliatesView />; }
