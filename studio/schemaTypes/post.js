import {defineField, defineType} from 'sanity'

export const post = defineType({
  name: 'post',
  title: 'Yazılar / Blog',
  type: 'document',
  fields: [
    defineField({
      name: 'titleTr',
      title: 'Başlık (Türkçe)',
      type: 'string',
    }),
    defineField({
      name: 'titleEn',
      title: 'Title (English)',
      type: 'string',
    }),
    defineField({
      name: 'slug',
      title: 'URL Bağlantısı (Slug)',
      type: 'slug',
      options: {source: 'titleTr'},
      
      name: 'linkedinUrl',
      title: 'LinkedIn URL',
      type: 'url',
      description: 'Yazının LinkedIn üzerindeki bağlantısı (örn. https://lnkd.in/p/d3b8r2EV)',

    }),
    defineField({
      name: 'publishedAt',
      title: 'Yayın Tarihi',
      type: 'datetime',
    }),
    defineField({
      name: 'linkedinUrl',
      title: 'LinkedIn Makale Bağlantısı',
      description: 'Dolu girilirse yazı doğrudan bu LinkedIn bağlantısına yönlendirir.',
      type: 'url',
    }),
    defineField({
      name: 'coverImage',
      title: 'Kapak Görseli',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'excerptTr',
      title: 'Özet (Türkçe)',
      type: 'text',
    }),
    defineField({
      name: 'excerptEn',
      title: 'Excerpt (English)',
      type: 'text',
    }),
    defineField({
      name: 'bodyTr',
      title: 'İçerik (Türkçe)',
      type: 'array',
      of: [{type: 'block'}, {type: 'image'}],
    }),
    defineField({
      name: 'bodyEn',
      title: 'Content (English)',
      type: 'array',
      of: [{type: 'block'}, {type: 'image'}],
    }),
  ],
})

