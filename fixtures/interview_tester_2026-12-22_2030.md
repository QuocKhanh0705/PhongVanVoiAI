# Phỏng vấn Tester Junior

- Ngành: IT
- Vị trí: Tester
- Cấp độ: Junior
- Bắt đầu: 2026-12-22T20:30:00+07:00
- Kết thúc: 2026-12-22T20:42:00+07:00
- Công cụ AI: Claude

## Tổng quan

Điểm phiên: **65/100**, 2 trên 5 câu.

| Tiêu chí | Điểm trung bình (1-5) |
| --- | --- |
| Kiến thức | 3.0 |
| Chiều sâu | 2.5 |
| Rõ ràng | 3.5 |
| Đúng trọng tâm | 4.5 |
| Tự tin (qua cách viết) | 3.0 |

- Số từ trung bình: 50
- Thời gian trả lời trung bình: 96 giây
- Từ rào đón trung bình: 2

## Ưu điểm

- Phân biệt đúng regression và retest (câu 1)

## Khuyết điểm

- Chưa nêu được giá trị sát biên khi nói về boundary value (câu 2)

## Kiến thức cần nắm lại

- **boundary value analysis** (câu 2, 50 điểm): Chọn giá trị tại biên, ngay dưới và ngay trên biên

## Lịch sử đối thoại

**Người phỏng vấn:**

> Chào bạn, mình phụ trách phỏng vấn vị trí Tester hôm nay. Regression testing khác retest ở điểm nào?

**Ứng viên:**

> Retest là chạy lại đúng test case đã fail sau khi bug được sửa, để xác nhận bug đã hết. Regression testing là chạy lại các test case liên quan, kể cả những case đã pass, để chắc rằng thay đổi mới không làm hỏng chức năng cũ. Ở dự án trước, sau mỗi bản build em retest bug trước, rồi chạy bộ regression. Có lẽ bộ đó khoảng 80 case.

**Người phỏng vấn:**

> Cảm ơn bạn. Bạn áp dụng boundary value analysis thế nào?

**Ứng viên:**

> Em không chắc lắm, hình như là chọn giá trị lớn nhất và nhỏ nhất để test. Có lẽ là nhập số thật to xem có lỗi không.

## Dữ liệu

```json
{
  "schemaVersion": "1.0",
  "sessionId": "2026-12-22T20:30:00+07:00-tester",
  "industry": "IT",
  "role": "Tester",
  "level": "Junior",
  "language": "vi",
  "aiTool": "Claude",
  "startedAt": "2026-12-22T20:30:00+07:00",
  "endedAt": "2026-12-22T20:42:00+07:00",
  "endReason": "user_stopped",
  "plannedQuestions": 5,
  "overallScore": 65,
  "strengths": [
    "Phân biệt đúng regression và retest (câu 1)"
  ],
  "weaknesses": [
    "Chưa nêu được giá trị sát biên khi nói về boundary value (câu 2)"
  ],
  "questions": [
    {
      "no": 1,
      "question": "Regression testing khác retest ở điểm nào?",
      "keywords": [
        "regression testing",
        "retest"
      ],
      "status": "answered",
      "scores": {
        "knowledge": 4,
        "depth": 3,
        "clarity": 4,
        "relevance": 5,
        "confidence": 4
      },
      "score": 79,
      "wordCount": 71,
      "responseSeconds": 74,
      "hedgeCount": 1,
      "toReview": ""
    },
    {
      "no": 2,
      "question": "Bạn áp dụng boundary value analysis thế nào?",
      "keywords": [
        "boundary value analysis"
      ],
      "status": "answered",
      "scores": {
        "knowledge": 2,
        "depth": 2,
        "clarity": 3,
        "relevance": 4,
        "confidence": 2
      },
      "score": 50,
      "wordCount": 28,
      "responseSeconds": 118,
      "hedgeCount": 3,
      "toReview": "Chọn giá trị tại biên, ngay dưới và ngay trên biên"
    }
  ]
}
```
