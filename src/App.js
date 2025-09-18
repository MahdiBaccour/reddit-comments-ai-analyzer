import React, { useState } from 'react';

const RedditAnalyzer = () => {
  const [formData, setFormData] = useState({
    subreddit: '',
    postId: '',
    email: '',
  });
  const [status, setStatus] = useState({
    type: 'idle',
    message: '',
    details: {},
  });
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Icons
  const MessageSquare = () => <span className="icon">💬</span>;
  const Mail = () => <span className="icon">📧</span>;
  const TrendingUp = () => <span className="icon">📈</span>;
  const Clock = () => <span className="icon">⏱️</span>;
  const CheckCircle = () => <span className="icon">✅</span>;
  const XCircle = () => <span className="icon">❌</span>;
  const AlertCircle = () => <span className="icon">⚠️</span>;
  const Loader2 = () => <span className="spinner icon">⏳</span>;
  const Send = () => <span className="icon">🚀</span>;
  const Users = () => <span className="icon">👥</span>;
  const BarChart3 = () => <span className="icon">📊</span>;
  const Sparkles = () => <span className="icon">✨</span>;
  const ArrowRight = () => <span className="icon">➡️</span>;
  const Search = () => <span className="icon">🔍</span>;

  const N8N_WEBHOOK_URL = 'https://mbaccour01.app.n8n.cloud/webhook-test/reddit-analyzer';

  const analysisSteps = [
    { icon: Users, label: 'Fetching Comments', description: 'Collecting comments from Reddit' },
    { icon: BarChart3, label: 'Processing Data', description: 'Organizing and cleaning comment data' },
    { icon: Sparkles, label: 'AI Analysis', description: 'Generating insights with Gemini AI' },
    { icon: Mail, label: 'Sending Report', description: 'Delivering analysis to your email' },
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const simulateProgress = () => {
    return new Promise((resolve) => {
      const intervals = [8375, 21875, 12500, 6250]; // Total: 80 seconds
      let currentStepIndex = 0;

      const progressTimer = setInterval(() => {
        if (currentStepIndex < analysisSteps.length) {
          setCurrentStep(currentStepIndex);
          currentStepIndex++;
        } else {
          clearInterval(progressTimer);
          resolve();
        }
      }, intervals[currentStepIndex] || 15000);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { subreddit, postId, email } = formData;

    if (!subreddit || !postId || !email) {
      setStatus({
        type: 'error',
        message: 'Please fill in all fields',
        details: {},
      });
      return;
    }

    if (!validateEmail(email)) {
      setStatus({
        type: 'error',
        message: 'Please enter a valid email address',
        details: {},
      });
      return;
    }

    setIsSubmitting(true);
    setCurrentStep(0);
    setStatus({
      type: 'loading',
      message: 'Please wait, analyzing comments...',
      details: { step: 'initializing' },
    });

    try {
      const cleanSubreddit = subreddit.replace(/^r\//, '').trim();

      // Start progress simulation
      const progressPromise = simulateProgress();

      // Make API call
      const apiResponse = await fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subreddit: cleanSubreddit,
          postId: postId,
          email: email,
          timestamp: new Date().toISOString(),
          source: 'react-frontend',
        }),
      });

      console.log('API Response Status:', apiResponse.status);
      console.log('API Response OK:', apiResponse.ok);

      if (!apiResponse.ok) {
        throw new Error(`HTTP ${apiResponse.status}: ${apiResponse.statusText}`);
      }

      let result;
      try {
        const responseText = await apiResponse.text();
        console.log('Raw API Response:', responseText);
        result = JSON.parse(responseText);
        console.log('Parsed API Response:', result);
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError);
        throw new Error('Invalid response format from server');
      }

      // Wait for progress simulation to complete
      await progressPromise;

      // Ensure the final step is marked as active
      setCurrentStep(analysisSteps.length - 1);

      // Handle the "Workflow was started" response
      if (result.message === 'Workflow was started') {
        setStatus({
          type: 'success',
          message: 'Analysis started successfully! You will receive an email with the report shortly.',
          details: {
            subreddit: cleanSubreddit,
            email: email,
            workflowStarted: true,
          },
        });
      }
      // Check if the workflow completed successfully
      else if (result.success === true || (result.emailSent && result.commentsAnalyzed)) {
        setStatus({
          type: 'success',
          message: 'Analysis completed successfully!',
          details: {
            subreddit: result.subreddit || cleanSubreddit,
            commentsAnalyzed: result.commentsAnalyzed || 'Unknown',
            email: result.email || email,
            emailSent: result.emailSent || true,
          },
        });
      } else if (result.success === false || result.error) {
        throw new Error(result.error || result.message || 'Analysis failed');
      } else {
        console.warn('Unexpected response format:', result);
        throw new Error('Unexpected response format from server');
      }
    } catch (error) {
      console.error('Analysis error:', error);

      let errorMessage = 'An unexpected error occurred';
      let errorType = 'error';

      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        errorMessage = 'Connection failed. Please check your internet connection and try again.';
      } else if (error.message.includes('HTTP 4')) {
        errorMessage = 'Request error. Please check your input data and try again.';
      } else if (error.message.includes('HTTP 5')) {
        errorMessage = 'Server error. Please try again in a few minutes.';
      } else if (error.message.toLowerCase().includes('no comments found')) {
        errorMessage = 'No comments found for this post. Please verify the subreddit and post ID.';
        errorType = 'warning';
      } else if (error.message.toLowerCase().includes('invalid post id')) {
        errorMessage = 'Invalid post ID format. Please check the post ID and try again.';
      } else if (error.message.toLowerCase().includes('mail') || error.message.toLowerCase().includes('email')) {
        errorMessage = 'Analysis completed but failed to send email. Please check your email address.';
        errorType = 'warning';
      } else if (error.message && !error.message.includes('JSON') && !error.message.includes('parse')) {
        errorMessage = error.message;
      }

      setStatus({
        type: errorType,
        message: errorMessage,
        details: { error: error.message, timestamp: new Date().toISOString() },
      });

      setCurrentStep(0);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusIcon = () => {
    switch (status.type) {
      case 'loading':
        return <Loader2 />;
      case 'success':
        return <CheckCircle />;
      case 'error':
        return <XCircle />;
      case 'warning':
        return <AlertCircle />;
      default:
        return null;
    }
  };

  return (
    <div className="reddit-analyzer-container">
      <style>{`
        * {
          box-sizing: border-box;
        }
        
        .reddit-analyzer-container {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          position: relative;
          overflow-x: hidden;
        }
        
        .reddit-analyzer-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-image: 
            radial-gradient(circle at 20% 80%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
            radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.08) 0%, transparent 50%);
          pointer-events: none;
        }
        
        .container {
          position: relative;
          z-index: 1;
          padding: 40px;
          max-width: 1600px;
          margin: 0 auto;
        }
        
        .header-section {
          text-align: center;
          margin-bottom: 64px;
          padding: 80px 40px;
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
        }
        
        .header-icon {
          width: 100px;
          height: 100px;
          background: linear-gradient(45deg, #ff6b6b, #feca57);
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 32px;
          font-size: 40px;
          box-shadow: 0 8px 32px rgba(255, 107, 107, 0.3);
        }
        
        .header-title {
          font-size: 56px;
          font-weight: 800;
          color: white;
          margin-bottom: 20px;
          text-shadow: 0 2px 20px rgba(0, 0, 0, 0.3);
          line-height: 1.1;
        }
        
        .header-subtitle {
          font-size: 24px;
          color: rgba(255, 255, 255, 0.9);
          margin-bottom: 48px;
          max-width: 800px;
          margin-left: auto;
          margin-right: auto;
          line-height: 1.6;
        }
        
        .feature-badges {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 40px;
          flex-wrap: wrap;
        }
        
        .feature-badge {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px 24px;
          background: rgba(255, 255, 255, 0.1);
          border-radius: 50px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          color: white;
          font-size: 16px;
          font-weight: 500;
          backdrop-filter: blur(10px);
          transition: all 0.3s ease;
        }
        
        .feature-badge:hover {
          background: rgba(255, 255, 255, 0.15);
          transform: translateY(-2px);
        }
        
        .main-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 64px;
          align-items: start;
        }
        
        @media (max-width: 1024px) {
          .main-grid {
            grid-template-columns: 1fr;
            gap: 48px;
          }
        }
        
        .card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: 40px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          transition: all 0.3s ease;
          margin-bottom: 48px;
        }
        
        .card:hover {
          transform: translateY(-4px);
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15);
        }
        
        .section-title {
          font-size: 28px;
          font-weight: 700;
          color: #2d3748;
          margin-bottom: 32px;
          display: flex;
          align-items: center;
          gap: 16px;
        }
        
        .icon {
          font-size: 24px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        
        .form-group {
          margin-bottom: 32px;
        }
        
        .form-label {
          display: block;
          font-size: 18px;
          font-weight: 600;
          color: #4a5568;
          margin-bottom: 12px;
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .input-field {
          width: 100%;
          padding: 20px 24px;
          border: 2px solid #e2e8f0;
          border-radius: 16px;
          background: #f7fafc;
          transition: all 0.3s ease;
          font-size: 18px;
          font-weight: 500;
          color: #2d3748;
        }
        
        .input-field:focus {
          outline: none;
          border-color: #667eea;
          background: white;
          box-shadow: 0 0 0 4px rgba(102, 126, 234, 0.1);
        }
        
        .input-field:hover {
          background: white;
          border-color: #cbd5e0;
        }
        
        .helper-text {
          font-size: 16px;
          color: #718096;
          margin-top: 12px;
          line-height: 1.5;
        }
        
        .btn-primary {
          width: 100%;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          font-weight: 700;
          padding: 20px 40px;
          border-radius: 16px;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 16px;
          font-size: 20px;
          transition: all 0.3s ease;
          box-shadow: 0 8px 32px rgba(102, 126, 234, 0.3);
          margin-top: 32px;
        }
        
        .btn-primary:hover:not(:disabled) {
          transform: translateY(-3px);
          box-shadow: 0 12px 40px rgba(102, 126, 234, 0.4);
          background: linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%);
        }
        
        .btn-primary:active {
          transform: translateY(-1px);
        }
        
        .btn-primary:disabled {
          opacity: 0.7;
          cursor: not-allowed;
          transform: none;
          box-shadow: 0 8px 32px rgba(102, 126, 234, 0.2);
        }
        
        .spinner {
          animation: spin 1s linear infinite;
          display: inline-block;
        }
        
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        .progress-container {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: 40px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          margin-bottom: 32px;
        }
        
        .progress-step {
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 20px;
          border-radius: 16px;
          transition: all 0.5s ease;
          margin-bottom: 20px;
          position: relative;
        }
        
        .progress-step:last-child {
          margin-bottom: 0;
        }
        
        .step-active {
          background: linear-gradient(135deg, #dbeafe 0%, #e0f2fe 100%);
          border: 2px solid #3b82f6;
        }
        
        .step-completed {
          background: linear-gradient(135deg, #dcfce7 0%, #d1fae5 100%);
          border: 2px solid #22c55e;
        }
        
        .step-pending {
          background: #f8fafc;
          border: 2px solid #e2e8f0;
        }
        
        .step-icon {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          font-weight: bold;
          flex-shrink: 0;
          transition: all 0.3s ease;
        }
        
        .step-content {
          flex: 1;
        }
        
        .step-label {
          font-weight: 700;
          font-size: 18px;
          margin-bottom: 6px;
        }
        
        .step-description {
          font-size: 16px;
          opacity: 0.8;
        }
        
        .status-container {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: 40px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
        }
        
        .status-header {
          display: flex;
          align-items: center;
          gap: 20px;
          margin-bottom: 20px;
        }
        
        .status-icon {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
          flex-shrink: 0;
        }
        
        .status-success .status-icon { background: linear-gradient(135deg, #22c55e, #16a34a); color: white; }
        .status-error .status-icon { background: linear-gradient(135deg, #ef4444, #dc2626); color: white; }
        .status-warning .status-icon { background: linear-gradient(135deg, #f59e0b, #d97706); color: white; }
        .status-loading .status-icon { background: linear-gradient(135deg, #3b82f6, #2563eb); color: white; }
        
        .status-title {
          font-size: 24px;
          font-weight: 700;
          margin-bottom: 12px;
        }
        
        .status-success .status-title { color: #166534; }
        .status-error .status-title { color: #dc2626; }
        .status-warning .status-title { color: #ca8a04; }
        .status-loading .status-title { color: #2563eb; }
        
        .status-message {
          color: #4b5563;
          font-size: 18px;
          line-height: 1.6;
        }
        
        .success-details {
          margin-top: 24px;
          padding: 24px;
          background: linear-gradient(135deg, #dcfce7 0%, #f0fdf4 100%);
          border-radius: 16px;
          border: 1px solid #22c55e;
        }
        
        .detail-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          font-size: 16px;
        }
        
        .detail-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        
        .detail-label {
          font-weight: 600;
          color: #374151;
        }
        
        .detail-value {
          color: #166534;
          font-weight: 500;
        }
        
        .info-card {
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(248, 250, 252, 0.95) 100%);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: 40px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
        }
        
        .info-list {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        
        .info-item {
          display: flex;
          align-items: flex-start;
          gap: 20px;
          padding: 20px;
          background: rgba(255, 255, 255, 0.7);
          border-radius: 16px;
          transition: all 0.3s ease;
        }
        
        .info-item:hover {
          background: rgba(255, 255, 255, 0.9);
          transform: translateX(8px);
        }
        
        .info-bullet {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          font-size: 20px;
          color: white;
          font-weight: bold;
        }
        
        .bullet-1 { background: linear-gradient(135deg, #3b82f6, #2563eb); }
        .bullet-2 { background: linear-gradient(135deg, #7c3aed, #6d28d9); }
        .bullet-3 { background: linear-gradient(135deg, #22c55e, #16a34a); }
        .bullet-4 { background: linear-gradient(135deg, #ef4444, #dc2626); }
        
        .info-text {
          color: #4b5563;
          font-size: 18px;
          line-height: 1.6;
          font-weight: 500;
        }
        
        @media (max-width: 1024px) {
          .container { padding: 24px; }
          .header-section { padding: 60px 24px; }
          .header-title { font-size: 48px; }
          .header-subtitle { font-size: 20px; }
          .feature-badges { gap: 24px; }
          .feature-badge { padding: 12px 20px; font-size: 14px; }
          .card { padding: 32px; }
          .section-title { font-size: 24px; }
          .detail-grid { grid-template-columns: 1fr; }
        }
        
        @media (max-width: 768px) {
          .header-title { font-size: 36px; }
          .header-subtitle { font-size: 18px; }
          .feature-badges { gap: 16px; }
          .feature-badge { padding: 10px 16px; font-size: 13px; }
          .card { padding: 24px; }
          .section-title { font-size: 20px; }
          .input-field { font-size: 16px; padding: 16px 20px; }
          .btn-primary { font-size: 18px; padding: 16px 32px; }
        }
        
        @media (max-width: 480px) {
          .container { padding: 16px; }
          .header-section { padding: 40px 16px; }
          .header-title { font-size: 28px; }
          .header-subtitle { font-size: 16px; }
          .card { padding: 20px; }
          .btn-primary { font-size: 16px; padding: 14px 24px; }
        }
      `}</style>

      <div className="container">
        <div className="header-section">
          <div className="header-icon">
            <MessageSquare />
          </div>
          <h1 className="header-title">Reddit Comments Analyzer</h1>
          <p className="header-subtitle">
            Transform Reddit discussions into actionable insights with AI-powered analysis and professional reports
          </p>
          <div className="feature-badges">
            <div className="feature-badge">
              <TrendingUp />
              <span>Sentiment Analysis</span>
            </div>
            <div className="feature-badge">
              <BarChart3 />
              <span>Data Insights</span>
            </div>
            <div className="feature-badge">
              <Mail />
              <span>Email Reports</span>
            </div>
          </div>
        </div>

        <div className="main-grid">
          <div className="card analysis-form">
            <h2 className="section-title">
              <Search />
              Analysis Configuration
            </h2>
            
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">
                  📱 Reddit Community (Subreddit)
                </label>
                <input
                  type="text"
                  name="subreddit"
                  value={formData.subreddit}
                  onChange={handleInputChange}
                  placeholder="gaming, technology, AskReddit, funny..."
                  className="input-field"
                />
                <p className="helper-text">
                  Enter the subreddit name without "r/" prefix
                </p>
              </div>

              <div className="form-group">
                <label className="form-label">
                  🔗 Reddit Post ID
                </label>
                <input
                  type="text"
                  name="postId"
                  value={formData.postId}
                  onChange={handleInputChange}
                  placeholder="abc123xyz"
                  className="input-field"
                />
                <div className="helper-text">
                  <p>Found in the Reddit post URL after "/comments/"</p>
                  <p style={{ marginTop: '8px', fontWeight: '600' }}>
                    Example: reddit.com/r/community/comments/<strong>abc123xyz</strong>/title
                  </p>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  📧 Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="your@email.com"
                  className="input-field"
                />
                <p className="helper-text">
                  Where you want to receive the analysis report
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 />
                    <span>Analyzing Comments...</span>
                  </>
                ) : (
                  <>
                    <Send />
                    <span>Start Analysis</span>
                    <ArrowRight />
                  </>
                )}
              </button>
            </form>
          </div>

          {(isSubmitting || status.type !== 'idle') ? (
            <div className="card progress-status-container">
              {isSubmitting && (
                <div className="progress-container">
                  <h3 className="section-title">
                    <Clock />
                    Analysis Progress
                  </h3>
                  
                  {analysisSteps.map((step, index) => {
                    const Icon = step.icon;
                    const isActive = index === currentStep && status.type !== 'success';
                    const isCompleted = index < currentStep || (index === currentStep && status.type === 'success');

                    return (
                      <div
                        key={index}
                        className={`progress-step ${isActive ? 'step-active' : isCompleted ? 'step-completed' : 'step-pending'}`}
                      >
                        <div
                          className="step-icon"
                          style={{
                            background: isActive
                              ? 'linear-gradient(135deg, #3b82f6, #2563eb)'
                              : isCompleted
                                ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                                : '#e2e8f0',
                            color: isActive || isCompleted ? 'white' : '#9ca3af',
                          }}
                        >
                          {isActive ? <Loader2 /> : isCompleted ? <CheckCircle /> : <Icon />}
                        </div>
                        <div className="step-content">
                          <div
                            className="step-label"
                            style={{
                              color: isActive ? '#1d4ed8' : isCompleted ? '#166534' : '#6b7280',
                            }}
                          >
                            {step.label}
                          </div>
                          <div
                            className="step-description"
                            style={{
                              color: isActive ? '#2563eb' : isCompleted ? '#15803d' : '#9ca3af',
                            }}
                          >
                            {step.description}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {status.type !== 'idle' && (
                <div className={`status-container status-${status.type}`}>
                  <div className="status-header">
                    <div className="status-icon">
                      {getStatusIcon()}
                    </div>
                    <div>
                      <h3 className="status-title">
                        {status.type === 'loading' ? 'Please Wait' :
                         status.type === 'success' ? 'Analysis Completed!' :
                         status.type === 'warning' ? 'Partial Success' :
                         'Analysis Failed'}
                      </h3>
                      <p className="status-message">
                        {status.message}
                      </p>
                    </div>
                  </div>
                  
                  {status.type === 'success' && status.details.commentsAnalyzed && !status.details.workflowStarted && (
                    <div className="success-details">
                      <div className="detail-grid">
                        <div className="detail-item">
                          <span className="detail-label">Subreddit:</span>
                          <span className="detail-value">r/{status.details.subreddit}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Comments Analyzed:</span>
                          <span className="detail-value">{status.details.commentsAnalyzed}</span>
                        </div>
                        <div className="detail-item" style={{ gridColumn: 'span 2' }}>
                          <span className="detail-label">Report sent to:</span>
                          <span className="detail-value">{status.details.email}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {status.type === 'success' && status.details.workflowStarted && (
                    <div className="success-details">
                      <div className="detail-grid">
                        <div className="detail-item">
                          <span className="detail-label">Subreddit:</span>
                          <span className="detail-value">r/{status.details.subreddit}</span>
                        </div>
                        <div className="detail-item" style={{ gridColumn: 'span 2' }}>
                          <span className="detail-label">Report will be sent to:</span>
                          <span className="detail-value">{status.details.email}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="card info-card">
              <h3 className="section-title">
                <Sparkles />
                What This Tool Does
              </h3>
              <ul className="info-list">
                <li className="info-item">
                  <div className="info-bullet bullet-1">🔍</div>
                  <span className="info-text">Fetches and analyzes Reddit comments using advanced AI technology</span>
                </li>
                <li className="info-item">
                  <div className="info-bullet bullet-2">📊</div>
                  <span className="info-text">Generates comprehensive sentiment analysis and key insights</span>
                </li>
                <li className="info-item">
                  <div className="info-bullet bullet-3">📧</div>
                  <span className="info-text">Sends professional HTML reports directly to your email</span>
                </li>
                <li className="info-item">
                  <div className="info-bullet bullet-4">💡</div>
                  <span className="info-text">Provides actionable recommendations based on community feedback</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RedditAnalyzer;