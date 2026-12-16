import PostsGrid from './PostsGrid';

export const metadata = { title: 'Posts' };

export default function PostsPage() {
  return (
    <main className="shell">
      <PostsGrid />
    </main>
  );
}
