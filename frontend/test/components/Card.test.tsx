import { render, screen } from '@testing-library/react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

describe('Card Component', () => {
  it('should render card with title and description', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Test Title</CardTitle>
          <CardDescription>Test Description</CardDescription>
        </CardHeader>
        <CardContent>
          <p>Card content</p>
        </CardContent>
      </Card>
    );

    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test Description')).toBeInTheDocument();
    expect(screen.getByText('Card content')).toBeInTheDocument();
  });

  it('should render card with only content', () => {
    render(
      <Card>
        <CardContent>
          <p>Only content</p>
        </CardContent>
      </Card>
    );

    expect(screen.getByText('Only content')).toBeInTheDocument();
  });

  it('should render card with proper structure', () => {
    const { container } = render(
      <Card>
        <CardContent>Content</CardContent>
      </Card>
    );

    const card = container.querySelector('div');
    expect(card).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });
});

