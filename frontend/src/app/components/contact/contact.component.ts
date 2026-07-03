import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContactService } from '../../services/contact.service';

@Component({
  selector: 'app-contact',
  imports: [FormsModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css'
})
export class ContactComponent {
  name = '';
  email = '';
  subject = '';
  messageText = '';
  loading = false;
  successMsg = '';
  errorMsg = '';

  constructor(private contactService: ContactService) {}

  onSubmit() {
    if (!this.name || !this.email || !this.subject || !this.messageText) {
      this.errorMsg = 'Please fill in all fields.';
      return;
    }

    this.loading = true;
    this.errorMsg = '';
    this.successMsg = '';

    this.contactService.sendMessage({
      name: this.name,
      email: this.email,
      subject: this.subject,
      message: this.messageText
    }).subscribe({
      next: (res) => {
        this.loading = false;
        this.successMsg = res.message;
        this.name = '';
        this.email = '';
        this.subject = '';
        this.messageText = '';
      },
      error: (err) => {
        this.loading = false;
        this.errorMsg = err.error?.message || 'Failed to send message.';
      }
    });
  }
}
