import dynamic from 'next/dynamic';

const SignChat = dynamic(() => import('@/components/SignChat'), { ssr: false });

export default function Page() {
  return <SignChat />;
}
