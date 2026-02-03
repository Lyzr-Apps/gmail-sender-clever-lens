'use client'

import { useState } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  FiMail,
  FiSend,
  FiRefreshCw,
  FiChevronDown,
  FiChevronUp,
  FiSearch,
  FiCheck,
  FiAlertCircle,
  FiLoader,
  FiClock,
  FiUser,
  FiEdit3
} from 'react-icons/fi'

const AGENT_ID = '6981b6a01232615655494611'

// Types
interface EmailFormData {
  to: string
  cc: string
  bcc: string
  subject: string
  intent: string
}

interface GeneratedDraft {
  subject: string
  body: string
  to: string
  cc?: string
  bcc?: string
}

interface SentEmail {
  id: string
  to: string
  subject: string
  body: string
  sentAt: string
  cc?: string
  bcc?: string
}

interface FeedbackMessage {
  type: 'success' | 'error' | 'info'
  message: string
}

export default function Home() {
  // Form state
  const [formData, setFormData] = useState<EmailFormData>({
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    intent: ''
  })

  // UI state
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [activeTab, setActiveTab] = useState('compose')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isRefining, setIsRefining] = useState(false)
  const [isSending, setIsSending] = useState(false)

  // Draft state
  const [generatedDraft, setGeneratedDraft] = useState<GeneratedDraft | null>(null)
  const [editedBody, setEditedBody] = useState('')

  // History state
  const [sentEmails, setSentEmails] = useState<SentEmail[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null)

  // Feedback state
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null)

  // Email validation
  const isValidEmail = (email: string): boolean => {
    if (!email.trim()) return false
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email.trim())
  }

  const validateEmails = (emails: string): boolean => {
    if (!emails.trim()) return true // Optional fields
    const emailList = emails.split(',').map(e => e.trim())
    return emailList.every(e => isValidEmail(e))
  }

  // Show feedback
  const showFeedback = (type: 'success' | 'error' | 'info', message: string) => {
    setFeedback({ type, message })
    setTimeout(() => setFeedback(null), 5000)
  }

  // Generate draft
  const handleGenerateDraft = async () => {
    // Validation
    if (!isValidEmail(formData.to)) {
      showFeedback('error', 'Please enter a valid recipient email address')
      return
    }
    if (!formData.subject.trim()) {
      showFeedback('error', 'Please enter a subject')
      return
    }
    if (!formData.intent.trim()) {
      showFeedback('error', 'Please describe what you want to communicate')
      return
    }
    if (formData.cc && !validateEmails(formData.cc)) {
      showFeedback('error', 'Please enter valid CC email addresses')
      return
    }
    if (formData.bcc && !validateEmails(formData.bcc)) {
      showFeedback('error', 'Please enter valid BCC email addresses')
      return
    }

    setIsGenerating(true)
    setFeedback(null)

    try {
      const message = `Generate a professional email draft with the following details:
To: ${formData.to}
${formData.cc ? `CC: ${formData.cc}` : ''}
${formData.bcc ? `BCC: ${formData.bcc}` : ''}
Subject: ${formData.subject}
Message Intent: ${formData.intent}

Please create a well-structured, professional email body.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        // Parse the response - agent should return email draft
        const responseData = result.response.result

        // Extract email body from various possible response formats
        let emailBody = ''
        if (responseData.email_body || responseData.body || responseData.draft) {
          emailBody = responseData.email_body || responseData.body || responseData.draft
        } else if (responseData.message || responseData.text || responseData.content) {
          emailBody = responseData.message || responseData.text || responseData.content
        } else if (typeof responseData === 'string') {
          emailBody = responseData
        } else {
          emailBody = JSON.stringify(responseData, null, 2)
        }

        const draft: GeneratedDraft = {
          to: formData.to,
          subject: responseData.subject || formData.subject,
          body: emailBody,
          cc: formData.cc || undefined,
          bcc: formData.bcc || undefined
        }

        setGeneratedDraft(draft)
        setEditedBody(emailBody)
        showFeedback('success', 'Email draft generated successfully!')
      } else {
        showFeedback('error', result.response.message || 'Failed to generate draft')
      }
    } catch (error) {
      showFeedback('error', 'An error occurred while generating the draft')
    } finally {
      setIsGenerating(false)
    }
  }

  // Refine draft
  const handleRefineDraft = async () => {
    if (!generatedDraft) return

    setIsRefining(true)
    setFeedback(null)

    try {
      const message = `Please refine and improve this email draft to make it more professional, clear, and effective:

Subject: ${generatedDraft.subject}
Current Draft:
${editedBody}

Please provide an improved version.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        const responseData = result.response.result

        // Extract refined body
        let refinedBody = ''
        if (responseData.email_body || responseData.body || responseData.draft) {
          refinedBody = responseData.email_body || responseData.body || responseData.draft
        } else if (responseData.message || responseData.text || responseData.content) {
          refinedBody = responseData.message || responseData.text || responseData.content
        } else if (typeof responseData === 'string') {
          refinedBody = responseData
        } else {
          refinedBody = JSON.stringify(responseData, null, 2)
        }

        setEditedBody(refinedBody)
        setGeneratedDraft(prev => prev ? { ...prev, body: refinedBody } : null)
        showFeedback('success', 'Email draft refined successfully!')
      } else {
        showFeedback('error', result.response.message || 'Failed to refine draft')
      }
    } catch (error) {
      showFeedback('error', 'An error occurred while refining the draft')
    } finally {
      setIsRefining(false)
    }
  }

  // Send email
  const handleSendEmail = async () => {
    if (!generatedDraft) return

    setIsSending(true)
    setFeedback(null)

    try {
      const message = `Send this email via Gmail:
To: ${generatedDraft.to}
${generatedDraft.cc ? `CC: ${generatedDraft.cc}` : ''}
${generatedDraft.bcc ? `BCC: ${generatedDraft.bcc}` : ''}
Subject: ${generatedDraft.subject}
Body:
${editedBody}

Please send this email now.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        // Add to sent emails history
        const newEmail: SentEmail = {
          id: Date.now().toString(),
          to: generatedDraft.to,
          subject: generatedDraft.subject,
          body: editedBody,
          sentAt: new Date().toISOString(),
          cc: generatedDraft.cc,
          bcc: generatedDraft.bcc
        }

        setSentEmails(prev => [newEmail, ...prev])

        // Reset form
        setFormData({
          to: '',
          cc: '',
          bcc: '',
          subject: '',
          intent: ''
        })
        setGeneratedDraft(null)
        setEditedBody('')
        setShowCcBcc(false)

        showFeedback('success', 'Email sent successfully!')

        // Switch to history tab after 2 seconds
        setTimeout(() => setActiveTab('history'), 2000)
      } else {
        showFeedback('error', result.response.message || 'Failed to send email')
      }
    } catch (error) {
      showFeedback('error', 'An error occurred while sending the email')
    } finally {
      setIsSending(false)
    }
  }

  // Filter emails by search
  const filteredEmails = sentEmails.filter(email => {
    const query = searchQuery.toLowerCase()
    return (
      email.to.toLowerCase().includes(query) ||
      email.subject.toLowerCase().includes(query)
    )
  })

  // Format date
  const formatDate = (isoString: string): string => {
    const date = new Date(isoString)
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
                <FiMail className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Smart Email Composer</h1>
                <p className="text-xs text-gray-500">AI-Powered Email Assistant</p>
              </div>
            </div>
            <Badge variant="outline" className="gap-1.5 px-3 py-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-medium">Gmail Connected</span>
            </Badge>
          </div>
        </div>
      </header>

      {/* Feedback Alert */}
      {feedback && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <Alert
            variant={feedback.type === 'error' ? 'destructive' : 'default'}
            className={
              feedback.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-900'
                : feedback.type === 'info'
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : ''
            }
          >
            {feedback.type === 'success' && <FiCheck className="h-4 w-4" />}
            {feedback.type === 'error' && <FiAlertCircle className="h-4 w-4" />}
            {feedback.type === 'info' && <FiAlertCircle className="h-4 w-4" />}
            <AlertDescription>{feedback.message}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 mb-8">
            <TabsTrigger value="compose" className="gap-2">
              <FiEdit3 className="w-4 h-4" />
              Compose
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <FiClock className="w-4 h-4" />
              History
            </TabsTrigger>
          </TabsList>

          {/* Compose Tab */}
          <TabsContent value="compose" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Email Form */}
              <Card className="shadow-lg border-blue-100">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-transparent">
                  <CardTitle className="text-lg font-semibold text-gray-900">
                    New Email
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  {/* To Field */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      To <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="email"
                      placeholder="recipient@example.com"
                      value={formData.to}
                      onChange={(e) => setFormData(prev => ({ ...prev, to: e.target.value }))}
                      className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>

                  {/* CC/BCC Toggle */}
                  {!showCcBcc && (
                    <button
                      onClick={() => setShowCcBcc(true)}
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                    >
                      <FiChevronDown className="w-4 h-4" />
                      Add CC/BCC
                    </button>
                  )}

                  {/* CC Field */}
                  {showCcBcc && (
                    <>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">CC</label>
                        <Input
                          type="text"
                          placeholder="cc@example.com (comma separated)"
                          value={formData.cc}
                          onChange={(e) => setFormData(prev => ({ ...prev, cc: e.target.value }))}
                          className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>

                      {/* BCC Field */}
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">BCC</label>
                        <Input
                          type="text"
                          placeholder="bcc@example.com (comma separated)"
                          value={formData.bcc}
                          onChange={(e) => setFormData(prev => ({ ...prev, bcc: e.target.value }))}
                          className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>

                      <button
                        onClick={() => setShowCcBcc(false)}
                        className="text-sm text-gray-500 hover:text-gray-700 font-medium flex items-center gap-1"
                      >
                        <FiChevronUp className="w-4 h-4" />
                        Hide CC/BCC
                      </button>
                    </>
                  )}

                  {/* Subject Field */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Subject <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="text"
                      placeholder="Email subject"
                      value={formData.subject}
                      onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                      className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>

                  {/* Message Intent */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Message Intent <span className="text-red-500">*</span>
                    </label>
                    <Textarea
                      placeholder="Describe what you want to communicate in this email..."
                      value={formData.intent}
                      onChange={(e) => setFormData(prev => ({ ...prev, intent: e.target.value }))}
                      className="min-h-[120px] border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                    <p className="text-xs text-gray-500">
                      Tell us what you want to say, and we'll craft a professional email for you.
                    </p>
                  </div>

                  {/* Generate Button */}
                  <Button
                    onClick={handleGenerateDraft}
                    disabled={isGenerating}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-medium py-2.5"
                  >
                    {isGenerating ? (
                      <>
                        <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                        Generating Draft...
                      </>
                    ) : (
                      <>
                        <FiEdit3 className="w-4 h-4 mr-2" />
                        Generate Draft
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Email Preview */}
              <Card className="shadow-lg border-blue-100">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-transparent">
                  <CardTitle className="text-lg font-semibold text-gray-900">
                    Email Preview
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  {!generatedDraft ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                        <FiMail className="w-8 h-8 text-blue-600" />
                      </div>
                      <p className="text-gray-500 text-sm">
                        Your generated email draft will appear here
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Email Metadata */}
                      <div className="space-y-3 pb-4 border-b">
                        <div className="flex items-start gap-2">
                          <FiUser className="w-4 h-4 text-gray-400 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500">To</p>
                            <p className="text-sm text-gray-900 truncate">{generatedDraft.to}</p>
                          </div>
                        </div>
                        {generatedDraft.cc && (
                          <div className="flex items-start gap-2">
                            <FiUser className="w-4 h-4 text-gray-400 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-gray-500">CC</p>
                              <p className="text-sm text-gray-900 truncate">{generatedDraft.cc}</p>
                            </div>
                          </div>
                        )}
                        <div className="pt-2">
                          <p className="text-sm font-semibold text-gray-900">
                            {generatedDraft.subject}
                          </p>
                        </div>
                      </div>

                      {/* Editable Body */}
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-gray-700">
                          Email Body (Editable)
                        </label>
                        <Textarea
                          value={editedBody}
                          onChange={(e) => setEditedBody(e.target.value)}
                          className="min-h-[240px] font-sans text-sm border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={handleRefineDraft}
                          disabled={isRefining}
                          variant="outline"
                          className="flex-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                        >
                          {isRefining ? (
                            <>
                              <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                              Refining...
                            </>
                          ) : (
                            <>
                              <FiRefreshCw className="w-4 h-4 mr-2" />
                              Refine
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={handleSendEmail}
                          disabled={isSending}
                          className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white"
                        >
                          {isSending ? (
                            <>
                              <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                              Sending...
                            </>
                          ) : (
                            <>
                              <FiSend className="w-4 h-4 mr-2" />
                              Send Email
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-6">
            <Card className="shadow-lg border-blue-100">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-transparent">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-semibold text-gray-900">
                    Sent Emails
                  </CardTitle>
                  <Badge variant="secondary" className="font-mono">
                    {sentEmails.length}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-6">
                {/* Search Bar */}
                <div className="relative mb-6">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Search by recipient or subject..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>

                {/* Email List */}
                {filteredEmails.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <FiMail className="w-8 h-8 text-gray-400" />
                    </div>
                    <p className="text-gray-500 text-sm">
                      {sentEmails.length === 0
                        ? 'No emails sent yet'
                        : 'No emails match your search'
                      }
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredEmails.map((email) => (
                      <div
                        key={email.id}
                        className="border rounded-lg hover:border-blue-200 transition-colors"
                      >
                        <button
                          onClick={() => setExpandedEmailId(
                            expandedEmailId === email.id ? null : email.id
                          )}
                          className="w-full p-4 text-left"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <FiUser className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {email.to}
                                </p>
                              </div>
                              <p className="text-sm text-gray-700 font-medium truncate">
                                {email.subject}
                              </p>
                              <div className="flex items-center gap-1 mt-1">
                                <FiClock className="w-3 h-3 text-gray-400" />
                                <p className="text-xs text-gray-500">
                                  {formatDate(email.sentAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                Sent
                              </Badge>
                              {expandedEmailId === email.id ? (
                                <FiChevronUp className="w-4 h-4 text-gray-400" />
                              ) : (
                                <FiChevronDown className="w-4 h-4 text-gray-400" />
                              )}
                            </div>
                          </div>
                        </button>

                        {/* Expanded Email Details */}
                        {expandedEmailId === email.id && (
                          <>
                            <Separator />
                            <div className="p-4 bg-gray-50 space-y-3">
                              {email.cc && (
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">CC</p>
                                  <p className="text-sm text-gray-700">{email.cc}</p>
                                </div>
                              )}
                              {email.bcc && (
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">BCC</p>
                                  <p className="text-sm text-gray-700">{email.bcc}</p>
                                </div>
                              )}
                              <div>
                                <p className="text-xs text-gray-500 mb-2">Email Body</p>
                                <div className="bg-white p-3 rounded border border-gray-200 text-sm text-gray-700 whitespace-pre-wrap">
                                  {email.body}
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
